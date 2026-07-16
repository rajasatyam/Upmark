import { authService } from '@/services/auth/session';
import type { ReportType } from '@/types/domain';
import { createErpClient } from './client';
import { parseAttendance, parseProfile, parseSemesters, parseTransport } from './parsers';
import { SessionRequiredError } from './errors';

export const erpClient = createErpClient(authService);
export const erp = {
  async fetchSemesters(signal?: AbortSignal) {
    const session = authService.getSession();
    if (!session) throw new SessionRequiredError();
    const response = await erpClient.get('/api/SubjectAttendance', {
      params: { userFromClient: 0, userId: session.userId },
      signal,
    });
    return parseSemesters(response.data);
  },
  async fetchAttendance(userId: number, signal?: AbortSignal) {
    const response = await erpClient.get('/api/SubjectAttendance/GetPresentAbsentStudent', {
      params: { isDateWise: false, termId: 0, userId, y: 0 },
      signal,
    });
    return parseAttendance(response.data);
  },
  async fetchProfile(signal?: AbortSignal) {
    const session = authService.getSession();
    if (!session) throw new SessionRequiredError();
    const response = await erpClient.get('/api/User', {
      params: { Id: session.userId, val: 0, val1: 0, val2: 0, val3: 0 },
      signal,
    });
    return parseProfile(response.data);
  },
  async fetchTransport(type: ReportType, signal?: AbortSignal) {
    const session = authService.getSession();
    if (!session) throw new SessionRequiredError();
    const admissionNumber =
      type === 7
        ? (await erp.fetchProfile(signal)).admissionNumber
        : session.username.length > 3
          ? session.username.slice(0, -3)
          : '';
    if (!admissionNumber)
      throw new RangeError('Your student number is unavailable. Check your ERP profile.');
    const response = await erpClient.get('/api/TransportAttendanceReport', {
      params: { admissionNumber, type },
      signal,
    });
    return parseTransport(response.data);
  },
};
