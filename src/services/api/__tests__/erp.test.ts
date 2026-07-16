import MockAdapter from 'axios-mock-adapter';
import { erp, erpClient } from '../erp';

jest.mock('@/services/auth/session', () => {
  const session = {
    accessToken: 'synthetic-token',
    sessionId: 'sid',
    userId: '42',
    xToken: 'xt',
    expiresAt: 9999999999999,
    username: 'ADMISSIONxyz',
  };
  return {
    authService: {
      getSession: () => session,
      getAuthorizedSession: async () => session,
      getGeneration: () => 1,
      markUnauthorized: jest.fn(),
    },
  };
});

describe('ERP request contracts', () => {
  let mock: MockAdapter;
  beforeEach(() => {
    mock = new MockAdapter(erpClient);
  });
  afterEach(() => mock.restore());
  test('semester request uses authenticated user identity', async () => {
    mock.onGet('/api/SubjectAttendance').reply(200, [{ semester: 2, userId: 102 }]);
    expect(await erp.fetchSemesters()).toEqual([
      { id: 2, userId: 102, name: 'Semester 2', courseName: '', batchName: '' },
    ]);
    expect(mock.history.get[0]?.params).toEqual({ userFromClient: 0, userId: '42' });
  });
  test('attendance uses semester identity while header retains authenticated identity', async () => {
    mock
      .onGet('/api/SubjectAttendance/GetPresentAbsentStudent')
      .reply(200, { attendanceData: [], extraLectures: [] });
    await erp.fetchAttendance(102);
    expect(mock.history.get[0]?.params).toEqual({
      isDateWise: false,
      termId: 0,
      userId: 102,
      y: 0,
    });
    expect(mock.history.get[0]?.headers?.['x-userid']).toBe('42');
  });
  test('profile sends all verified zero-valued parameters', async () => {
    mock.onGet('/api/User').reply(200, { firstName: 'Sample' });
    await erp.fetchProfile();
    expect(mock.history.get[0]?.params).toEqual({ Id: '42', val: 0, val1: 0, val2: 0, val3: 0 });
  });
  test('technical training uses type 11 and username-derived admission number', async () => {
    mock.onGet('/api/TransportAttendanceReport').reply(200, []);
    await erp.fetchTransport(11);
    expect(mock.history.get).toHaveLength(1);
    expect(mock.history.get[0]?.params).toEqual({ admissionNumber: 'ADMISSION', type: 11 });
  });
  test('PDP first loads the profile admission number and uses type 7', async () => {
    mock
      .onGet('/api/User')
      .reply(200, { firstName: 'Sample', admissionNumber: 'PROFILE-ADMISSION' });
    mock
      .onGet('/api/TransportAttendanceReport')
      .reply(200, [{ attendanceDate: '2026-11-03', isInAbsent: false }]);
    expect(await erp.fetchTransport(7)).toMatchObject({ present: 1, total: 1 });
    expect(mock.history.get.map((config) => config.url)).toEqual([
      '/api/User',
      '/api/TransportAttendanceReport',
    ]);
    expect(mock.history.get[1]?.params).toEqual({ admissionNumber: 'PROFILE-ADMISSION', type: 7 });
  });
  test('missing PDP admission number prevents a guessed request', async () => {
    mock.onGet('/api/User').reply(200, { firstName: 'Sample' });
    await expect(erp.fetchTransport(7)).rejects.toThrow('student number is unavailable');
    expect(mock.history.get).toHaveLength(1);
  });
});
