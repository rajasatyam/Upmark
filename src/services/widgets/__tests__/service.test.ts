import type { AttendanceData, Session } from '@/types/domain';
import { getWidgetInfo } from 'react-native-android-widget';
import { clearWidgets, refreshWidgets, syncForeground } from '../index';
import { WIDGET_TASK_BUDGET_MS } from '../snapshot';

const mockValues = new Map<string, string>();
let mockSession: Session | null = null;
const mockFetchSemesters = jest.fn();
const mockFetchAttendance = jest.fn();

jest.mock('react-native/Libraries/Utilities/Platform', () => ({
  __esModule: true,
  default: {
    OS: 'android',
    select: (options: { android?: unknown; default?: unknown }) =>
      options.android ?? options.default,
  },
}));
jest.mock('react-native-android-widget', () => ({
  getWidgetInfo: jest.fn(async () => []),
  requestWidgetUpdateById: jest.fn(async () => undefined),
  requestPinWidget: jest.fn(async () => true),
}));
jest.mock('@/services/auth/session', () => ({
  authService: {
    initialize: jest.fn(async () => undefined),
    getSession: () => mockSession,
    getAuthorizedSession: jest.fn(async () => mockSession),
  },
}));
jest.mock('@/services/api/erp', () => ({
  erp: {
    fetchSemesters: (...args: unknown[]) => mockFetchSemesters(...args),
    fetchAttendance: (...args: unknown[]) => mockFetchAttendance(...args),
  },
}));
jest.mock('@/services/storage', () => ({
  preferencesStorage: {
    getString: (key: string) => mockValues.get(key),
    set: (key: string, value: string) => mockValues.set(key, value),
    remove: (key: string) => mockValues.delete(key),
  },
}));
jest.mock('../AttendanceWidget', () => ({
  AttendanceWidget: () => null,
  widgetRepresentation: () => ({}),
}));

const record: AttendanceData = {
  present: 3,
  absent: 1,
  total: 4,
  percentage: 75,
  events: [],
  subjects: [],
};
const snapshotKey = 'upmark.widget.snapshot.v1';
const flushMicrotasks = async () => {
  for (let iteration = 0; iteration < 30; iteration++) await Promise.resolve();
};

describe('widget refresh lifecycle', () => {
  beforeEach(async () => {
    mockSession = {
      userId: 'account-a',
      accessToken: 'test-token',
      sessionId: 'test-session',
      xToken: 'test-x',
      username: 'test-user',
      expiresAt: Date.now() + 60_000,
    };
    await clearWidgets();
    jest.clearAllMocks();
    mockFetchSemesters.mockResolvedValue([
      { id: 1, userId: 10 },
      { id: 3, userId: 30 },
    ]);
    mockFetchAttendance.mockResolvedValue(record);
  });

  afterEach(() => jest.useRealTimers());

  it('coalesces provider refreshes and uses the latest semester', async () => {
    const first = refreshWidgets();
    const second = refreshWidgets();
    expect(second).toBe(first);
    await first;
    expect(mockFetchSemesters).toHaveBeenCalledTimes(1);
    expect(mockFetchAttendance).toHaveBeenCalledWith(30, expect.any(AbortSignal));
    expect(JSON.parse(mockValues.get(snapshotKey)!)).toMatchObject({
      present: 3,
      total: 4,
      status: 'ready',
    });
  });

  it('does not fetch without an authenticated account', async () => {
    mockSession = null;
    await refreshWidgets();
    expect(mockFetchSemesters).not.toHaveBeenCalled();
    expect(JSON.parse(mockValues.get(snapshotKey)!)).toMatchObject({
      accountId: null,
      status: 'signed-out',
    });
  });

  it('does not restore data when logout occurs during a request', async () => {
    let resolveAttendance!: (data: AttendanceData) => void;
    mockFetchAttendance.mockReturnValueOnce(
      new Promise<AttendanceData>((resolve) => {
        resolveAttendance = resolve;
      }),
    );
    const pending = refreshWidgets();
    await flushMicrotasks();
    expect(mockFetchAttendance).toHaveBeenCalledTimes(1);
    mockSession = null;
    await clearWidgets();
    resolveAttendance(record);
    await pending;
    expect(mockValues.has(snapshotKey)).toBe(false);
  });

  it('retains the exact last successful sync time when offline', async () => {
    const updatedAt = Date.now() - 1_000;
    await syncForeground(record, 'account-a', updatedAt);
    mockFetchAttendance.mockRejectedValueOnce(
      Object.assign(new Error('offline'), { isAxiosError: true, code: 'ERR_NETWORK' }),
    );
    await refreshWidgets();
    expect(JSON.parse(mockValues.get(snapshotKey)!)).toMatchObject({
      status: 'offline',
      updatedAt,
      present: 3,
      total: 4,
    });
  });

  it('does not overwrite a newer snapshot with older cached foreground data', async () => {
    const updatedAt = Date.now();
    await syncForeground(record, 'account-a', updatedAt);
    await syncForeground(
      { ...record, present: 1, absent: 3, percentage: 25 },
      'account-a',
      updatedAt - 1,
    );
    expect(JSON.parse(mockValues.get(snapshotKey)!)).toMatchObject({ updatedAt, present: 3 });
  });

  it('does not redraw identical data for multiple screen subscribers', async () => {
    const updatedAt = Date.now();
    await syncForeground(record, 'account-a', updatedAt);
    jest.mocked(getWidgetInfo).mockClear();
    await syncForeground(record, 'account-a', updatedAt);
    expect(getWidgetInfo).not.toHaveBeenCalled();
  });

  it('aborts at the task deadline and discards a late network response', async () => {
    jest.useFakeTimers();
    let resolveAttendance!: (data: AttendanceData) => void;
    mockFetchAttendance.mockReturnValueOnce(
      new Promise<AttendanceData>((resolve) => {
        resolveAttendance = resolve;
      }),
    );
    const pending = refreshWidgets();
    await flushMicrotasks();
    const signal = mockFetchAttendance.mock.calls[0]?.[1] as AbortSignal;
    await jest.advanceTimersByTimeAsync(WIDGET_TASK_BUDGET_MS);
    await pending;
    expect(signal.aborted).toBe(true);
    expect(JSON.parse(mockValues.get(snapshotKey)!)).toMatchObject({
      status: 'error',
      updatedAt: null,
    });
    resolveAttendance(record);
    await flushMicrotasks();
    expect(JSON.parse(mockValues.get(snapshotKey)!)).toMatchObject({
      status: 'error',
      updatedAt: null,
    });
  });
});
