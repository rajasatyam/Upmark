import type { AttendanceData } from '@/types/domain';

export const WIDGET_STALE_AFTER_MS = 60 * 60 * 1000;
export const WIDGET_TASK_BUDGET_MS = 24_000;
export const WIDGET_NAMES = {
  detailed: 'HomeScreenWidgetProvider',
  compact: 'HomeScreenWidgetAltProvider',
} as const;

export type WidgetKind = keyof typeof WIDGET_NAMES;
export type WidgetStatus =
  'ready' | 'loading' | 'offline' | 'error' | 'auth-required' | 'signed-out';

/** Aggregate-only cache. ERP tokens, username and individual events never enter this store. */
export interface WidgetSnapshot {
  version: 1;
  accountId: string | null;
  present: number;
  total: number;
  updatedAt: number | null;
  attemptedAt: number | null;
  status: WidgetStatus;
}

export function signedOutSnapshot(): WidgetSnapshot {
  return {
    version: 1,
    accountId: null,
    present: 0,
    total: 0,
    updatedAt: null,
    attemptedAt: null,
    status: 'signed-out',
  };
}

export function makeSnapshot(
  data: AttendanceData,
  accountId: string,
  updatedAt: number,
): WidgetSnapshot {
  if (
    !accountId ||
    !Number.isSafeInteger(data.total) ||
    !Number.isSafeInteger(data.present) ||
    data.total > Number.MAX_SAFE_INTEGER / 100 ||
    data.present < 0 ||
    data.total < data.present ||
    !Number.isFinite(updatedAt) ||
    updatedAt <= 0
  ) {
    throw new Error('Invalid attendance summary for widget');
  }
  return {
    version: 1,
    accountId,
    present: data.present,
    total: data.total,
    updatedAt,
    attemptedAt: updatedAt,
    status: 'ready',
  };
}

export function parseSnapshot(raw: string | undefined): WidgetSnapshot {
  if (!raw) return signedOutSnapshot();
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object') return signedOutSnapshot();
    const item = value as Record<string, unknown>;
    if (
      item.version !== 1 ||
      !(item.accountId === null || typeof item.accountId === 'string') ||
      typeof item.present !== 'number' ||
      typeof item.total !== 'number' ||
      !Number.isSafeInteger(item.present) ||
      !Number.isSafeInteger(item.total) ||
      item.total > Number.MAX_SAFE_INTEGER / 100 ||
      item.present < 0 ||
      item.total < item.present ||
      !(
        item.updatedAt === null ||
        (typeof item.updatedAt === 'number' &&
          Number.isFinite(item.updatedAt) &&
          item.updatedAt > 0)
      ) ||
      !(
        item.attemptedAt === null ||
        (typeof item.attemptedAt === 'number' &&
          Number.isFinite(item.attemptedAt) &&
          item.attemptedAt > 0)
      ) ||
      !['ready', 'loading', 'offline', 'error', 'auth-required', 'signed-out'].includes(
        String(item.status),
      )
    )
      return signedOutSnapshot();
    if (!item.accountId || item.status === 'signed-out') return signedOutSnapshot();
    return item as unknown as WidgetSnapshot;
  } catch {
    return signedOutSnapshot();
  }
}

export function snapshotForAccount(
  snapshot: WidgetSnapshot,
  accountId: string | null,
): WidgetSnapshot {
  return accountId && snapshot.accountId === accountId ? snapshot : signedOutSnapshot();
}

export function snapshotStatusText(snapshot: WidgetSnapshot, now = Date.now()): string {
  if (snapshot.status === 'signed-out') return 'Open UpMark to sign in';
  if (snapshot.status === 'auth-required' && snapshot.updatedAt === null)
    return 'Open UpMark to sign in';
  if (
    snapshot.status === 'loading' &&
    snapshot.attemptedAt !== null &&
    now - snapshot.attemptedAt < WIDGET_TASK_BUDGET_MS
  )
    return 'Refreshing attendance…';
  if (snapshot.updatedAt === null)
    return snapshot.status === 'offline'
      ? 'Offline · open UpMark to retry'
      : 'Open UpMark to synchronize';
  const synced = new Date(snapshot.updatedAt);
  const date = `${synced.getDate()}/${synced.getMonth() + 1}`;
  const time = `${String(synced.getHours()).padStart(2, '0')}:${String(synced.getMinutes()).padStart(2, '0')}`;
  const prefix =
    snapshot.status === 'auth-required'
      ? 'Sign in to refresh · '
      : snapshot.status === 'offline'
        ? 'Offline · '
        : snapshot.status === 'error' || snapshot.status === 'loading'
          ? 'Refresh failed · '
          : now - snapshot.updatedAt >= WIDGET_STALE_AFTER_MS
            ? 'Outdated · '
            : '';
  return `${prefix}Synced ${date} ${time}`;
}

export function progressRingSvg(present: number, total: number, dark: boolean): string {
  const ratio = total > 0 ? Math.min(1, Math.max(0, present / total)) : 0;
  const circumference = 2 * Math.PI * 42;
  const color = ratio >= 0.75 ? '#5DD9B2' : '#F2AE66';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="none" stroke="${dark ? '#2B3547' : '#DFE5EF'}" stroke-width="7"/><circle cx="50" cy="50" r="42" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${circumference}" stroke-dashoffset="${circumference * (1 - ratio)}" transform="rotate(-90 50 50)"/></svg>`;
}
