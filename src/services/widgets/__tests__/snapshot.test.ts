import type { AttendanceData } from '@/types/domain';
import {
  makeSnapshot,
  parseSnapshot,
  progressRingSvg,
  signedOutSnapshot,
  snapshotForAccount,
  snapshotStatusText,
  WIDGET_STALE_AFTER_MS,
  WIDGET_TASK_BUDGET_MS,
} from '../snapshot';

const data: AttendanceData = {
  present: 3,
  absent: 1,
  total: 4,
  percentage: 75,
  events: [],
  subjects: [],
};
const now = new Date(2026, 10, 3, 12, 0).getTime();

describe('native widget snapshot', () => {
  it('round-trips only aggregate values and account scope', () => {
    const snapshot = makeSnapshot(data, 'account-a', now);
    expect(parseSnapshot(JSON.stringify(snapshot))).toEqual(snapshot);
    expect(Object.keys(snapshot).sort()).toEqual([
      'accountId',
      'attemptedAt',
      'present',
      'status',
      'total',
      'updatedAt',
      'version',
    ]);
  });

  it.each([
    undefined,
    '',
    '{',
    'null',
    '{}',
    JSON.stringify({
      version: 1,
      accountId: 'a',
      present: 6,
      total: 4,
      status: 'ready',
      updatedAt: now,
      attemptedAt: now,
    }),
  ])('rejects invalid or incompatible cache %p', (raw) => {
    expect(parseSnapshot(raw)).toEqual(signedOutSnapshot());
  });

  it('does not display a previous account after logout or switching', () => {
    const snapshot = makeSnapshot(data, 'account-a', now);
    expect(snapshotForAccount(snapshot, null)).toEqual(signedOutSnapshot());
    expect(snapshotForAccount(snapshot, 'account-b')).toEqual(signedOutSnapshot());
    expect(snapshotForAccount(snapshot, 'account-a')).toEqual(snapshot);
  });

  it('never marks a failed fetch as freshly synchronized', () => {
    const snapshot = {
      ...makeSnapshot(data, 'a', now),
      status: 'offline' as const,
      attemptedAt: now + 30_000,
    };
    expect(snapshotStatusText(snapshot, now + 30_000)).toContain('Offline · Synced');
    expect(snapshot.updatedAt).toBe(now);
  });

  it('marks cached records outdated and recovers a killed loading state', () => {
    const snapshot = makeSnapshot(data, 'a', now);
    expect(snapshotStatusText(snapshot, now + WIDGET_STALE_AFTER_MS)).toContain('Outdated');
    expect(snapshotStatusText({ ...snapshot, status: 'loading' }, now + 1)).toContain('Refreshing');
    expect(
      snapshotStatusText({ ...snapshot, status: 'loading' }, now + WIDGET_TASK_BUDGET_MS),
    ).toContain('Refresh failed');
  });

  it('reports missing credentials and real zero-class data separately', () => {
    expect(snapshotStatusText(signedOutSnapshot())).toBe('Open UpMark to sign in');
    const empty = makeSnapshot(
      { ...data, present: 0, absent: 0, total: 0, percentage: null },
      'a',
      now,
    );
    expect(empty.status).toBe('ready');
    expect(empty.updatedAt).toBe(now);
    expect(snapshotStatusText({ ...empty, status: 'auth-required' })).toMatch(/sign in/i);
    expect(snapshotStatusText({ ...empty, status: 'auth-required' })).toContain('Synced');
  });

  it('rejects impossible counts', () => {
    expect(() => makeSnapshot({ ...data, present: 5 }, 'a', now)).toThrow();
    expect(() => makeSnapshot({ ...data, total: -1 }, 'a', now)).toThrow();
    expect(() => makeSnapshot(data, '', now)).toThrow();
  });

  it('produces finite SVG geometry for no classes and clamps progress', () => {
    expect(progressRingSvg(0, 0, true)).not.toMatch(/NaN|Infinity/);
    expect(progressRingSvg(100, 100, false)).toContain('stroke-dashoffset="0"');
  });
});
