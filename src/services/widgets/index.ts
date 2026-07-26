import { isAxiosError } from 'axios';
import { createElement } from 'react';
import { Platform } from 'react-native';
import {
  getWidgetInfo,
  requestPinWidget,
  requestWidgetUpdateById,
} from 'react-native-android-widget';
import type { WidgetInfo, WidgetTaskHandlerProps } from 'react-native-android-widget';
import { authService } from '@/services/auth/session';
import { erp } from '@/services/api/erp';
import { SessionRequiredError, isRejectedLogin } from '@/services/api/errors';
import { preferencesStorage } from '@/services/storage';
import type { AttendanceData } from '@/types/domain';
import { AttendanceWidget, widgetRepresentation } from './AttendanceWidget';
import {
  makeSnapshot,
  parseSnapshot,
  signedOutSnapshot,
  snapshotForAccount,
  WIDGET_NAMES,
  WIDGET_TASK_BUDGET_MS,
} from './snapshot';
import type { WidgetKind, WidgetSnapshot } from './snapshot';

const SNAPSHOT_KEY = 'upmark.widget.snapshot.v1';
let generation = 0;
let pendingRefresh: Promise<void> | null = null;
let refreshController: AbortController | null = null;

function readSnapshot(): WidgetSnapshot {
  return snapshotForAccount(
    parseSnapshot(preferencesStorage.getString(SNAPSHOT_KEY)),
    authService.getSession()?.userId ?? null,
  );
}

function persist(snapshot: WidgetSnapshot) {
  preferencesStorage.set(SNAPSHOT_KEY, JSON.stringify(snapshot));
}

function CurrentWidget({ info, dark }: { info: WidgetInfo; dark: boolean }) {
  'use no memo';
  // The library evaluates this immediately before native drawing, after its asynchronous lookups.
  return AttendanceWidget({ snapshot: readSnapshot(), info, dark });
}

async function renderAll(): Promise<void> {
  if (Platform.OS !== 'android') return;
  const widgets = (
    await Promise.all(Object.values(WIDGET_NAMES).map((name) => getWidgetInfo(name)))
  ).flat();
  await Promise.all(
    widgets.map((widget) =>
      requestWidgetUpdateById({
        widgetName: widget.widgetName,
        widgetId: widget.widgetId,
        // Read at render time; do not capture an account's values before an async native call.
        renderWidget: (info) => ({
          light: createElement(CurrentWidget, { info, dark: false }),
          dark: createElement(CurrentWidget, { info, dark: true }),
        }),
      }),
    ),
  );
}

export async function syncForeground(
  data: AttendanceData,
  accountId: string,
  updatedAt: number,
): Promise<void> {
  if (Platform.OS !== 'android' || authService.getSession()?.userId !== accountId) return;
  const current = readSnapshot();
  // Rehydrated/older query results must not overwrite a more recent background synchronization.
  if (current.updatedAt !== null && current.updatedAt > updatedAt) return;
  if (
    current.updatedAt === updatedAt &&
    current.status === 'ready' &&
    current.present === data.present &&
    current.total === data.total
  )
    return;
  persist(makeSnapshot(data, accountId, updatedAt));
  await renderAll();
}

/** Called on logout and account replacement before another account's data can render. */
export async function clearWidgets(): Promise<void> {
  generation += 1;
  refreshController?.abort();
  pendingRefresh = null;
  preferencesStorage.remove(SNAPSHOT_KEY);
  await renderAll();
}

export async function pinWidget(kind: WidgetKind): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  return requestPinWidget({ widgetName: WIDGET_NAMES[kind] });
}

function failureStatus(error: unknown): WidgetSnapshot['status'] {
  if (error instanceof SessionRequiredError || isRejectedLogin(error)) return 'auth-required';
  if (isAxiosError(error) && !error.response && error.code !== 'ERR_CANCELED') return 'offline';
  return 'error';
}

async function performRefresh(): Promise<void> {
  const epoch = generation;
  const controller = new AbortController();
  refreshController = controller;
  let accountId: string | null = null;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const isCurrent = () =>
    epoch === generation && accountId !== null && authService.getSession()?.userId === accountId;
  const assertActive = () => {
    if (controller.signal.aborted || epoch !== generation)
      throw new Error('Widget refresh cancelled');
  };
  const fetchLatest = async () => {
    await authService.initialize();
    assertActive();
    accountId = authService.getSession()?.userId ?? null;
    if (!accountId) {
      persist(signedOutSnapshot());
      return;
    }
    const previous = readSnapshot();
    persist({ ...previous, accountId, status: 'loading', attemptedAt: Date.now() });
    await renderAll();
    assertActive();
    await authService.getAuthorizedSession();
    assertActive();
    const semesters = await erp.fetchSemesters(controller.signal);
    assertActive();
    if (!isCurrent()) return;
    const latest = [...semesters].sort((a, b) => b.id - a.id)[0];
    // No enrollment is valid empty data, not a fabricated attendance percentage.
    const data: AttendanceData = latest
      ? await erp.fetchAttendance(latest.userId, controller.signal)
      : { present: 0, absent: 0, total: 0, percentage: null, events: [], subjects: [] };
    assertActive();
    if (!isCurrent()) return;
    persist(makeSnapshot(data, accountId, Date.now()));
  };
  try {
    const deadline = new Promise<never>((_resolve, reject) => {
      timeout = setTimeout(() => {
        controller.abort();
        reject(new Error('Widget refresh exceeded its background time budget'));
      }, WIDGET_TASK_BUDGET_MS);
    });
    await Promise.race([fetchLatest(), deadline]);
  } catch (error) {
    if (isCurrent()) {
      persist({
        ...readSnapshot(),
        accountId,
        status: failureStatus(error),
        attemptedAt: Date.now(),
      });
    }
  } finally {
    if (timeout !== undefined) clearTimeout(timeout);
    if (refreshController === controller) refreshController = null;
    if (epoch === generation) await renderAll();
  }
}

/** Shared across widget instances so two provider updates do not duplicate ERP requests. */
export function refreshWidgets(): Promise<void> {
  if (Platform.OS !== 'android') return Promise.resolve();
  if (pendingRefresh) return pendingRefresh;
  const pending = performRefresh();
  pendingRefresh = pending;
  void pending
    .finally(() => {
      if (pendingRefresh === pending) pendingRefresh = null;
    })
    .catch(() => undefined);
  return pending;
}

export async function handleWidgetTask(props: WidgetTaskHandlerProps): Promise<void> {
  if (props.widgetAction === 'WIDGET_DELETED') return;
  if (!Object.values(WIDGET_NAMES).some((name) => name === props.widgetInfo.widgetName)) return;
  try {
    if (props.widgetAction === 'WIDGET_RESIZED') {
      await authService.initialize();
    } else if (props.widgetAction !== 'WIDGET_CLICK' || props.clickAction === 'REFRESH') {
      await refreshWidgets();
    }
    props.renderWidget(widgetRepresentation(readSnapshot(), props.widgetInfo));
  } catch {
    // Native rendering/Keystore may be unavailable before first unlock. Render saved state when possible.
    props.renderWidget(widgetRepresentation(readSnapshot(), props.widgetInfo));
  }
}
