import type {
  AttendanceData,
  AttendanceEvent,
  Profile,
  Semester,
  Session,
  SubjectAttendance,
  TransportData,
} from '@/types/domain';
import { summarize } from '@/features/attendance/calculations';
import { InvalidResponseError } from './errors';

function object(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new InvalidResponseError(label);
  return value as Record<string, unknown>;
}
function text(value: unknown) {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
}
function required(value: unknown, label: string) {
  const result = text(value);
  if (!result.trim()) throw new InvalidResponseError(label);
  return result;
}
export function dateKey(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const key = value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
  const [year, month, day] = key.split('-').map(Number);
  const date = new Date(`${key}T12:00:00Z`);
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() + 1 === month &&
    date.getUTCDate() === day
    ? key
    : null;
}
export function parseSession(value: unknown, username: string, now = Date.now()): Session {
  const row = object(value, 'login data');
  const expiresIn = Number(row.expires_in);
  if (
    !Number.isSafeInteger(expiresIn) ||
    expiresIn <= 0 ||
    !Number.isSafeInteger(now + expiresIn * 1000)
  )
    throw new InvalidResponseError('session expiry');
  return {
    accessToken: required(row.access_token, 'access token'),
    sessionId: required(row.SessionId, 'session ID'),
    userId: required(row['X-UserId'], 'user ID'),
    xToken: required(row.X_Token, 'session token'),
    expiresAt: now + expiresIn * 1000,
    username,
  };
}
export function parseSemesters(value: unknown): Semester[] {
  if (!Array.isArray(value)) throw new InvalidResponseError('semester data');
  const seen = new Set<number>();
  return value
    .flatMap((item) => {
      const row = object(item, 'semester row');
      const id = Number(row.semester),
        userId = Number(row.userId);
      if (
        !Number.isSafeInteger(id) ||
        id <= 0 ||
        !Number.isSafeInteger(userId) ||
        userId <= 0 ||
        seen.has(id)
      )
        return [];
      seen.add(id);
      return [
        {
          id,
          userId,
          name: `Semester ${id}`,
          courseName: text(row.courseName),
          batchName: text(row.batchName),
        },
      ];
    })
    .sort((a, b) => b.id - a.id);
}
export function parseAttendance(value: unknown): AttendanceData {
  const row = object(value, 'attendance data');
  if (!('attendanceData' in row) && !('extraLectures' in row))
    throw new InvalidResponseError('attendance event lists');
  const regular = row.attendanceData ?? [],
    extra = row.extraLectures ?? [];
  if (!Array.isArray(regular) || !Array.isArray(extra))
    throw new InvalidResponseError('attendance event lists');
  const names = new Map<string, { name: string; code: string | null }>();
  if (row.stdSubAtdDetails && typeof row.stdSubAtdDetails === 'object') {
    const detail = object(row.stdSubAtdDetails, 'subject metadata');
    const students = detail.studentSubjectAttendance;
    const first =
      Array.isArray(students) && students[0] ? object(students[0], 'student summary') : undefined;
    const metadata = first?.subjects ?? detail.subjects;
    if (Array.isArray(metadata))
      for (const item of metadata) {
        const subject = object(item, 'subject metadata');
        if (text(subject.id))
          names.set(text(subject.id), {
            name: text(subject.name),
            code: text(subject.code) || null,
          });
      }
  }
  for (const item of regular) {
    const event = object(item, 'attendance event');
    const id = text(event.subjectId);
    if (id && text(event.subjectName))
      names.set(id, { name: text(event.subjectName), code: names.get(id)?.code ?? null });
  }
  const events: AttendanceEvent[] = [
    ...regular.map((item) => ({ item, extra: false })),
    ...extra.map((item) => ({ item, extra: true })),
  ].map(({ item, extra }, index) => {
    const event = object(item, 'attendance event');
    if (typeof event.isAbsent !== 'boolean') throw new InvalidResponseError('attendance status');
    const subjectId =
      text(event.subjectId) || `name:${required(event.subjectName, 'subject identity')}`;
    return {
      id: `${extra ? 'extra' : 'regular'}:${index}`,
      subjectId,
      subjectName: text(event.subjectName) || names.get(subjectId)?.name || 'Unnamed subject',
      date: dateKey(event.absentDate),
      isAbsent: event.isAbsent,
      extra,
    };
  });
  const groups = new Map<string, AttendanceEvent[]>();
  for (const event of events) {
    const group = groups.get(event.subjectId) ?? [];
    group.push(event);
    groups.set(event.subjectId, group);
  }
  const subjects: SubjectAttendance[] = Array.from(groups, ([id, subjectEvents]) => ({
    id,
    name: subjectEvents[0]?.subjectName ?? names.get(id)?.name ?? 'Unnamed subject',
    code: names.get(id)?.code ?? null,
    events: subjectEvents,
    ...summarize(subjectEvents.filter((event) => !event.isAbsent).length, subjectEvents.length),
  }));
  for (const [id, metadata] of names)
    if (!groups.has(id))
      subjects.push({
        id,
        name: metadata.name || 'Unnamed subject',
        code: metadata.code,
        events: [],
        ...summarize(0, 0),
      });
  subjects.sort((a, b) => a.name.localeCompare(b.name));
  return {
    events,
    subjects,
    ...summarize(events.filter((event) => !event.isAbsent).length, events.length),
  };
}
export function parseProfile(value: unknown): Profile {
  const row = object(value, 'profile data');
  if (!('firstName' in row) && !('rollNumber' in row))
    throw new InvalidResponseError('profile fields');
  return {
    fullName: [row.firstName, row.middleName, row.lastName].map(text).filter(Boolean).join(' '),
    firstName: text(row.firstName),
    contactNumber: text(row.smsMobileNumber),
    rollNumber: text(row.rollNumber),
    semester: text(row.semester),
    section: text(row.sectionName),
    dob: dateKey(row.dob) ?? '',
    address: text(row.address),
    fatherName: text(row.fatherName),
    motherName: text(row.motherName),
    parentMobileNumber: text(row.parentMobileNumber),
    collegeEmail: text(row.email),
    admissionNumber: text(row.admissionNumber),
  };
}
export function parseTransport(value: unknown): TransportData {
  if (!Array.isArray(value)) throw new InvalidResponseError('transport records');
  const records = value
    .map((item, index) => {
      const row = object(item, 'transport record');
      const date = dateKey(row.attendanceDate);
      if (!date) throw new InvalidResponseError('transport date');
      if (row.isInAbsent != null && typeof row.isInAbsent !== 'boolean')
        throw new InvalidResponseError('transport status');
      return {
        id: String(index),
        date,
        isAbsent: typeof row.isInAbsent === 'boolean' ? row.isInAbsent : null,
        remarks: text(row.remarks),
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
  const present = records.filter((record) => record.isAbsent === false).length;
  const absent = records.filter((record) => record.isAbsent === true).length;
  const unknown = records.length - present - absent;
  return {
    records,
    present,
    absent,
    unknown,
    total: records.length,
    percentage: records.length && !unknown ? (100 * present) / records.length : null,
  };
}
