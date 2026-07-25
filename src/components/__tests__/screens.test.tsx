import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AxiosError, AxiosHeaders } from 'axios';
import { router } from 'expo-router';
import { useNetInfo, type NetInfoState } from '@react-native-community/netinfo';
import { useAuthStore } from '@/stores/auth';
import { useAttendance, useProfile } from '@/hooks/queries';
import { authService } from '@/services/auth/session';
import Login from '@/app/(auth)/login';
import Calendar from '@/app/(tabs)/calendar';
import { Calculator } from '@/components/attendance/Calculator';
import { AttendanceOverview } from '@/components/attendance/AttendanceOverview';
import { SyncStatus } from '@/components/ui';
import { getStudentBarcode } from '@/features/identity/studentBarcode';
import type { AttendanceData, Semester } from '@/types/domain';

// First native-component render and the full calendar accessibility tree can exceed
// Jest's 5-second default on Windows, especially alongside an Android build.
jest.setTimeout(20_000);

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
  useSegments: () => ['(auth)'],
}));
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn().mockResolvedValue(undefined) }));
jest.mock('lucide-react-native', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    Eye: View,
    EyeOff: View,
    LockKeyhole: View,
    ArrowLeft: View,
    ArrowUpRight: View,
    RefreshCw: View,
    WifiOff: View,
    ChevronLeft: View,
    ChevronRight: View,
    ChevronDown: View,
    Palette: View,
    X: View,
  };
});
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: jest.requireActual<typeof import('react-native')>('react-native').View,
}));
jest.mock('@react-native-community/netinfo', () => ({ useNetInfo: jest.fn() }));
jest.mock('@/hooks/queries', () => ({ useAttendance: jest.fn(), useProfile: jest.fn() }));
jest.mock('@/services/auth/session', () => ({
  authService: { login: jest.fn(), logout: jest.fn() },
}));
jest.mock('@shopify/flash-list', () => ({
  FlashList: ({
    data,
    renderItem,
    ListHeaderComponent,
    ListEmptyComponent,
  }: {
    data: unknown[];
    renderItem: (value: { item: unknown; index: number }) => React.ReactNode;
    ListHeaderComponent: React.ReactNode;
    ListEmptyComponent: React.ReactNode;
  }) => {
    const { View } = jest.requireActual<typeof import('react-native')>('react-native');
    return (
      <View>
        {ListHeaderComponent}
        {data.length
          ? data.map((item, index) => <View key={index}>{renderItem({ item, index })}</View>)
          : ListEmptyComponent}
      </View>
    );
  },
}));

const semester: Semester = {
  id: 1,
  userId: 10,
  name: 'Semester 1',
  courseName: 'B.Tech',
  batchName: '2026',
};
const now = new Date();
const month = new Date(now.getFullYear(), now.getMonth(), 1);
const classDate = new Date(now.getFullYear(), now.getMonth(), 14);
const classDay = `${classDate.getFullYear()}-${String(classDate.getMonth() + 1).padStart(2, '0')}-14`;
const attendance: AttendanceData = {
  present: 1,
  absent: 1,
  total: 2,
  percentage: 50,
  events: [
    {
      id: 'one',
      subjectId: 'alg',
      subjectName: 'Algorithms',
      date: classDay,
      isAbsent: false,
      extra: false,
    },
    {
      id: 'two',
      subjectId: 'alg',
      subjectName: 'Algorithms',
      date: classDay,
      isAbsent: true,
      extra: true,
    },
  ],
  subjects: [
    {
      id: 'alg',
      name: 'Algorithms',
      code: 'CS101',
      present: 1,
      absent: 1,
      total: 2,
      percentage: 50,
      events: [],
    },
  ],
};
const refetch = jest.fn().mockResolvedValue({});

function setAttendance(error: Error | null = null, data = attendance, currentSemester = semester) {
  jest.mocked(useAttendance).mockReturnValue({
    selected: currentSemester,
    selectSemester: jest.fn(),
    semesters: {
      data: [currentSemester],
      error: null,
      isPending: false,
      isFetching: false,
      refetch,
    },
    query: {
      data,
      dataUpdatedAt: Date.now() - 3600_000,
      error,
      isPending: false,
      isFetching: false,
      refetch,
    },
  } as unknown as ReturnType<typeof useAttendance>);
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(authService.login).mockReset();
  jest.mocked(authService.logout).mockReset();
  useAuthStore.setState({
    status: 'signedOut',
    account: null,
    renewalRequired: false,
    error: null,
  });
  jest.mocked(useNetInfo).mockReturnValue({
    type: 'none',
    isConnected: false,
    isInternetReachable: false,
    details: null,
  } as NetInfoState);
  jest
    .mocked(useProfile)
    .mockReturnValue({ data: undefined, refetch } as unknown as ReturnType<typeof useProfile>);
  setAttendance();
});

describe('attendance calculator UI', () => {
  test('updates projected percentage and recovery after a planned absence', async () => {
    await render(<Calculator present={75} total={100} />);
    expect(screen.getByText('75.00%')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Additional classes to miss'), '1');
    expect(screen.getByText('Attendance after missing 1')).toBeOnTheScreen();
    expect(screen.getByText('74.26%')).toBeOnTheScreen();
    expect(screen.getByText('3 classes')).toBeOnTheScreen();
  });
  test('rejects invalid input instead of showing a misleading projection', async () => {
    await render(<Calculator present={0} total={0} />);
    expect(screen.getByText('No classes yet')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Additional classes to miss'), '-1');
    expect(screen.getByText('Enter a whole number from 0 to 99999.')).toBeOnTheScreen();
    expect(screen.queryByText(/Attendance after missing/)).not.toBeOnTheScreen();
  });
});

describe('ERP sign in', () => {
  test('prevents signing in while secure credential cleanup is pending', async () => {
    useAuthStore.setState({ error: 'Retry secure credential cleanup.' });
    let resolve!: () => void;
    jest.mocked(authService.logout).mockImplementation(async () => {
      await new Promise<void>((done) => {
        resolve = done;
      });
      useAuthStore.setState({ error: null });
    });
    await render(<Login />);
    await fireEvent.changeText(screen.getByLabelText('ERP username'), 'student-test');
    await fireEvent.changeText(screen.getByLabelText('ERP password'), 'test-password');
    const submit = screen.getByLabelText('ERP password').props.onSubmitEditing as () => void;
    await fireEvent.press(screen.getByRole('button', { name: 'Retry cleanup' }));
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeDisabled();
    await act(() => {
      submit();
    });
    expect(authService.login).not.toHaveBeenCalled();
    await act(() => resolve());
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
  });
  test('surfaces failed secure credential cleanup and supports retry without signing in', async () => {
    const message = 'You are signed out, but secure credential cleanup failed. Retry cleanup.';
    useAuthStore.setState({ error: message });
    jest
      .mocked(authService.logout)
      .mockRejectedValueOnce(new Error('Keystore unavailable'))
      .mockImplementationOnce(async () => {
        useAuthStore.setState({ error: null });
      });
    await render(<Login />);
    expect(screen.getByText(message)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Retry cleanup' }));
    expect(screen.getByRole('button', { name: 'Retry cleanup' })).toBeEnabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Retry cleanup' }));
    expect(authService.logout).toHaveBeenCalledTimes(2);
    expect(authService.login).not.toHaveBeenCalled();
    expect(screen.queryByText(message)).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Retry cleanup' })).not.toBeOnTheScreen();
  });
  test('validates empty credentials without calling the ERP', async () => {
    await render(<Login />);
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
    expect(screen.getByText('Enter your ERP username and password.')).toBeOnTheScreen();
    expect(authService.login).not.toHaveBeenCalled();
  });
  test('preserves password whitespace, forwards remember choice, then navigates', async () => {
    jest.mocked(authService.login).mockResolvedValue(undefined);
    await render(<Login />);
    await fireEvent.changeText(screen.getByLabelText('ERP username'), ' student-test ');
    await fireEvent.changeText(screen.getByLabelText('ERP password'), ' password &+ ');
    await fireEvent(screen.getByLabelText('Keep me signed in'), 'valueChange', false);
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
    expect(authService.login).toHaveBeenCalledWith('student-test', ' password &+ ', false);
    expect(router.replace).toHaveBeenCalledWith('/(tabs)');
  });
  test('blocks duplicate keyboard submissions while sign in is pending', async () => {
    let resolve!: () => void;
    jest.mocked(authService.login).mockImplementation(
      () =>
        new Promise<void>((done) => {
          resolve = done;
        }),
    );
    await render(<Login />);
    await fireEvent.changeText(screen.getByLabelText('ERP username'), 'student-test');
    await fireEvent.changeText(screen.getByLabelText('ERP password'), 'test-password');
    const submit = screen.getByLabelText('ERP password').props.onSubmitEditing as () => void;
    await act(() => {
      submit();
      submit();
    });
    expect(authService.login).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeDisabled();
    await act(() => resolve());
    expect(router.replace).toHaveBeenCalledWith('/(tabs)');
  });
  test('presents an actionable authentication error and allows retry', async () => {
    const error = new AxiosError(
      'Request failed with status code 400',
      undefined,
      undefined,
      undefined,
      {
        status: 400,
        statusText: 'Bad Request',
        data: {},
        headers: {},
        config: { headers: new AxiosHeaders() },
      },
    );
    jest.mocked(authService.login).mockRejectedValue(error);
    await render(<Login />);
    await fireEvent.changeText(screen.getByLabelText('ERP username'), 'student-test');
    await fireEvent.changeText(screen.getByLabelText('ERP password'), 'test-password');
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
    expect(
      screen.getByText('The ERP rejected the request. Check your credentials or sign in again.'),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
    expect(router.replace).not.toHaveBeenCalled();
  });
  test('allows a user renewing a session to return to saved attendance', async () => {
    useAuthStore.setState({
      status: 'signedIn',
      renewalRequired: true,
      account: { id: '10', username: 'student-test' },
    });
    await render(<Login />);
    expect(screen.getByLabelText('ERP username')).toHaveDisplayValue('student-test');
    await fireEvent.press(screen.getByRole('button', { name: 'Back to saved attendance' }));
    expect(router.replace).toHaveBeenCalledWith('/(tabs)');
  });
});

describe('calendar and saved attendance', () => {
  test('falls back to all subjects when another tab changes to a semester without the selected subject', async () => {
    await render(<Calendar />);
    await fireEvent.press(screen.getByRole('button', { name: 'Algorithms' }));
    await fireEvent.press(
      screen.getByRole('button', {
        name: `${classDate.toLocaleDateString()}, 1 present, 1 absent`,
      }),
    );
    const nextSemesterData: AttendanceData = {
      ...attendance,
      events: attendance.events.map((event) => ({
        ...event,
        subjectId: 'calculus',
        subjectName: 'Calculus',
      })),
      subjects: attendance.subjects.map((subject) => ({
        ...subject,
        id: 'calculus',
        name: 'Calculus',
        code: 'MA201',
      })),
    };
    setAttendance(null, nextSemesterData, { ...semester, id: 2, userId: 20, name: 'Semester 2' });
    await screen.rerender(<Calendar />);
    expect(screen.getByRole('button', { name: 'All subjects', selected: true })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Calculus' })).toBeOnTheScreen();
    expect(screen.getByText('Present')).toBeOnTheScreen();
    expect(screen.getByText('Absent')).toBeOnTheScreen();
    expect(screen.queryByText('Algorithms')).not.toBeOnTheScreen();
  });
  test('navigates months and shows both classes on the selected date', async () => {
    await render(<Calendar />);
    expect(
      screen.getByText(month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Next month' }));
    expect(
      screen.getByText(
        new Date(month.getFullYear(), month.getMonth() + 1, 1).toLocaleDateString(undefined, {
          month: 'long',
          year: 'numeric',
        }),
      ),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Previous month' }));
    await fireEvent.press(
      screen.getByRole('button', {
        name: `${classDate.toLocaleDateString()}, 1 present, 1 absent`,
      }),
    );
    expect(screen.getByText('Present')).toBeOnTheScreen();
    expect(screen.getByText('Absent')).toBeOnTheScreen();
    expect(screen.getByText('Extra lecture')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Algorithms' }));
    expect(screen.getByRole('button', { name: 'Algorithms', selected: true })).toBeOnTheScreen();
  });
  test('keeps saved subjects visible after an offline refresh failure', async () => {
    setAttendance(new Error('Connection unavailable'));
    await render(<AttendanceOverview />);
    expect(screen.getByText(/Offline · saved data/)).toBeOnTheScreen();
    expect(screen.getByText(/Could not refresh. Showing saved data./)).toBeOnTheScreen();
    expect(screen.getByText('Algorithms')).toBeOnTheScreen();
    expect(screen.getByText(/1 of 2 classes attended/)).toBeOnTheScreen();
    await fireEvent.press(
      screen.getByRole('button', { name: 'Algorithms, 50.0 percent attendance' }),
    );
    expect(router.push).toHaveBeenCalledWith({ pathname: '/subject/[id]', params: { id: 'alg' } });
  });
  test('shows the last synchronization and makes failed refresh retryable', async () => {
    const retry = jest.fn();
    await render(
      <SyncStatus
        updatedAt={Date.now() - 3600_000}
        error={new Error('No network')}
        retry={retry}
      />,
    );
    expect(screen.getByText(/Offline · saved data/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByText(/Could not refresh. Showing saved data./));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});

test('student identity uses the source username suffix rule and valid Code39 characters', () => {
  expect(getStudentBarcode('2026001abc')).toBe('2026001');
  expect(getStudentBarcode('abc')).toBeNull();
  expect(getStudentBarcode('invalid@nameabc')).toBeNull();
});
