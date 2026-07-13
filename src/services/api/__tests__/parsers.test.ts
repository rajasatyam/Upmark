import {
  dateKey,
  parseAttendance,
  parseProfile,
  parseSemesters,
  parseSession,
  parseTransport,
} from '../parsers';
import { InvalidResponseError } from '../errors';

describe('source-grounded ERP parsers', () => {
  test('parses exact token response casing and relative expiry', () => {
    expect(
      parseSession(
        {
          access_token: 'token',
          SessionId: 'sid',
          'X-UserId': 42,
          X_Token: 'xt',
          expires_in: '60',
        },
        'studentxyz',
        1000,
      ),
    ).toEqual({
      accessToken: 'token',
      sessionId: 'sid',
      userId: '42',
      xToken: 'xt',
      expiresAt: 61000,
      username: 'studentxyz',
    });
  });
  test.each([
    {},
    { access_token: 'token', SessionId: 'sid', 'X-UserId': '42', X_Token: 'xt', expires_in: 0 },
    { access_token: '', SessionId: 'sid', 'X-UserId': '42', X_Token: 'xt', expires_in: 1 },
  ])('rejects malformed token responses', (value) => {
    expect(() => parseSession(value, 'studentxyz')).toThrow(InvalidResponseError);
  });
  test('sorts and deduplicates semesters while dropping invalid numeric entries', () => {
    expect(
      parseSemesters([
        { semester: '2', userId: '102', courseName: 'Course' },
        { semester: 4, userId: 104 },
        { semester: 2, userId: 999 },
        { semester: 0, userId: 10 },
        { semester: 'bad', userId: 1 },
      ]),
    ).toEqual([
      { id: 4, userId: 104, name: 'Semester 4', courseName: '', batchName: '' },
      { id: 2, userId: 102, name: 'Semester 2', courseName: 'Course', batchName: '' },
    ]);
    expect(parseSemesters([])).toEqual([]);
    expect(() => parseSemesters({ semesters: [] })).toThrow(InvalidResponseError);
  });
  test('combines regular/extra events, enriches codes and keeps identical names separate by ID', () => {
    const value = {
      attendanceData: [
        {
          subjectId: 1,
          subjectName: 'Mathematics',
          isAbsent: false,
          absentDate: '2026-11-03T09:00:00',
        },
        {
          subjectId: 1,
          subjectName: 'Mathematics',
          isAbsent: true,
          absentDate: '2026-11-03T10:00:00',
        },
        { subjectId: 2, subjectName: 'Mathematics', isAbsent: false, absentDate: '2026-11-04' },
      ],
      extraLectures: [
        { subjectId: 1, subjectName: null, isAbsent: false, absentDate: '2026-11-03T11:00:00' },
        { subjectId: 3, isAbsent: true, absentDate: null },
      ],
      stdSubAtdDetails: {
        studentSubjectAttendance: [
          {
            subjects: [
              { id: 1, name: 'Mathematics', code: 'M101' },
              { id: 2, name: 'Mathematics', code: 'M201' },
              { id: 4, name: 'Not started', code: 'N101' },
            ],
          },
        ],
      },
    };
    const result = parseAttendance(value);
    expect(result).toMatchObject({ total: 5, present: 3, absent: 2, percentage: 60 });
    expect(result.subjects.find((subject) => subject.id === '1')).toMatchObject({
      code: 'M101',
      total: 3,
      present: 2,
      absent: 1,
    });
    expect(result.subjects.find((subject) => subject.id === '2')).toMatchObject({
      code: 'M201',
      total: 1,
    });
    expect(result.subjects.find((subject) => subject.id === '4')).toMatchObject({
      total: 0,
      percentage: null,
    });
    expect(result.events.filter((event) => event.date === '2026-11-03')).toHaveLength(3);
    expect(result.events.find((event) => event.subjectId === '3')).toMatchObject({
      subjectName: 'Unnamed subject',
      date: null,
      extra: true,
    });
    expect(value.extraLectures[0]?.subjectName).toBeNull();
  });
  test('uses only event counts even when summary totals differ', () => {
    const result = parseAttendance({
      attendanceData: [{ subjectId: 1, subjectName: 'Course', isAbsent: false }],
      stdSubAtdDetails: {
        studentSubjectAttendance: [{ studentTotalAttendance: 999, subjects: [] }],
      },
    });
    expect(result.total).toBe(1);
  });
  test.each([
    {},
    { attendanceData: {} },
    { attendanceData: [{ subjectId: 1, isAbsent: 'false' }] },
    { attendanceData: [{ subjectId: 1 }] },
  ])('rejects invalid event structures or unknown status', (value) =>
    expect(() => parseAttendance(value)).toThrow(InvalidResponseError),
  );
  test('handles genuine empty attendance without making up subjects', () =>
    expect(parseAttendance({ attendanceData: [], extraLectures: [] })).toEqual({
      events: [],
      subjects: [],
      total: 0,
      present: 0,
      absent: 0,
      percentage: null,
    }));
  test.each([
    ['2024-02-29T23:30:00-08:00', '2024-02-29'],
    ['2026-11-03T00:30:00+05:30', '2026-11-03'],
    ['2025-02-29', null],
    ['2026-13-01', null],
    ['2026-04-31', null],
    ['03 Nov 2026', null],
    [null, null],
  ])('preserves the ERP calendar day for %s', (value, expected) =>
    expect(dateKey(value)).toBe(expected),
  );
  test('maps all profile fields without inventing missing values', () => {
    expect(
      parseProfile({
        firstName: 'Sample',
        middleName: null,
        lastName: 'Student',
        smsMobileNumber: '123',
        rollNumber: 'R01',
        semester: 2,
        sectionName: 'A',
        dob: '2000-01-02T00:00:00',
        address: 'Local',
        fatherName: 'Parent A',
        motherName: 'Parent B',
        parentMobileNumber: '456',
        email: 'sample@example.test',
        admissionNumber: 'AD01',
      }),
    ).toEqual({
      fullName: 'Sample Student',
      firstName: 'Sample',
      contactNumber: '123',
      rollNumber: 'R01',
      semester: '2',
      section: 'A',
      dob: '2000-01-02',
      address: 'Local',
      fatherName: 'Parent A',
      motherName: 'Parent B',
      parentMobileNumber: '456',
      collegeEmail: 'sample@example.test',
      admissionNumber: 'AD01',
    });
    expect(() => parseProfile({ error: 'No user' })).toThrow(InvalidResponseError);
  });
  test('preserves unknown transport statuses without overstating attendance', () => {
    const result = parseTransport([
      { attendanceDate: '2026-11-01', isInAbsent: false },
      { attendanceDate: '2026-11-03', isInAbsent: null },
      { attendanceDate: '2026-11-02', isInAbsent: true },
    ]);
    expect(result).toMatchObject({ total: 3, present: 1, absent: 1, unknown: 1, percentage: null });
    expect(result.records.map((record) => record.date)).toEqual([
      '2026-11-03',
      '2026-11-02',
      '2026-11-01',
    ]);
    expect(parseTransport([])).toMatchObject({ total: 0, percentage: null });
    expect(parseTransport([{ attendanceDate: '2026-11-03', isInAbsent: false }]).percentage).toBe(
      100,
    );
  });
  test.each([
    { attendanceDate: 'bad', isInAbsent: false },
    { attendanceDate: '2026-11-03', isInAbsent: 'false' },
  ])('rejects malformed transport records', (record) =>
    expect(() => parseTransport([record])).toThrow(InvalidResponseError),
  );
});
