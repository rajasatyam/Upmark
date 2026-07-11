export interface Account {
  id: string;
  username: string;
}
export interface Session {
  accessToken: string;
  sessionId: string;
  userId: string;
  xToken: string;
  expiresAt: number;
  username: string;
}
export interface Credentials {
  username: string;
  password: string;
}
export interface Semester {
  id: number;
  userId: number;
  name: string;
  courseName: string;
  batchName: string;
}
export interface AttendanceEvent {
  id: string;
  subjectId: string;
  subjectName: string;
  date: string | null;
  isAbsent: boolean;
  extra: boolean;
}
export interface AttendanceTotals {
  present: number;
  absent: number;
  total: number;
  percentage: number | null;
}
export interface SubjectAttendance extends AttendanceTotals {
  id: string;
  name: string;
  code: string | null;
  events: AttendanceEvent[];
}
export interface AttendanceData extends AttendanceTotals {
  events: AttendanceEvent[];
  subjects: SubjectAttendance[];
}
export interface Profile {
  fullName: string;
  firstName: string;
  contactNumber: string;
  rollNumber: string;
  semester: string;
  section: string;
  dob: string;
  address: string;
  fatherName: string;
  motherName: string;
  parentMobileNumber: string;
  collegeEmail: string;
  admissionNumber: string;
}
export interface TransportRecord {
  id: string;
  date: string;
  isAbsent: boolean | null;
  remarks: string;
}
export interface TransportData {
  records: TransportRecord[];
  present: number;
  absent: number;
  unknown: number;
  total: number;
  percentage: number | null;
}
export type ReportType = 7 | 11;
