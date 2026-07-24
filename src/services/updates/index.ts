import { create } from 'zustand';
import * as Updates from 'expo-updates';
import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { preferencesStorage } from '@/services/storage';
import { isVersionLower, parseVersion } from './version';

export const useUpdateStore = create<{ required: boolean; minVersion: string; available: boolean }>(
  () => ({ required: false, minVersion: '1.0.0', available: false }),
);
let check: Promise<void> | null = null;
let lastCheck = 0;
export function checkMinimumVersion(force = false): Promise<void> {
  if (check) return check;
  const cached = preferencesStorage.getString('minimum-version') ?? '1.0.0';
  const publish = (minimum: string) =>
    useUpdateStore.setState({
      minVersion: minimum,
      required: isVersionLower(Application.nativeApplicationVersion ?? '2.0.0', minimum),
    });
  publish(cached);
  if (
    !Constants.expoConfig?.extra?.firebaseConfigured ||
    (!force && Date.now() - lastCheck < 60 * 60 * 1000)
  )
    return Promise.resolve();
  check = (async () => {
    try {
      const { getApp } = await import('@react-native-firebase/app');
      const { getRemoteConfig, fetchAndActivate, getValue } =
        await import('@react-native-firebase/remote-config');
      const remote = getRemoteConfig(getApp());
      remote.settings = {
        minimumFetchIntervalMillis: force ? 0 : 60 * 60 * 1000,
        fetchTimeoutMillis: 10_000,
      };
      remote.defaultConfig = { min_required_version: cached };
      await fetchAndActivate(remote);
      const minimum = getValue(remote, 'min_required_version').asString();
      if (parseVersion(minimum)) {
        preferencesStorage.set('minimum-version', minimum);
        publish(minimum);
      }
      lastCheck = Date.now();
    } catch {
      /* A cached valid policy remains enforced; offline startup stays available. */
    } finally {
      check = null;
    }
  })();
  return check;
}
export async function checkForUpdates() {
  if (!Updates.isEnabled)
    return {
      available: false,
      message: 'Updates are available in a configured preview or production build.',
    };
  try {
    const result = await Updates.checkForUpdateAsync();
    useUpdateStore.setState({ available: result.isAvailable });
    return {
      available: result.isAvailable,
      message: result.isAvailable
        ? 'An update is available. Download and restart to apply it.'
        : 'UpMark is up to date.',
    };
  } catch {
    return {
      available: false,
      message: 'Could not check for updates. Your installed version is still available.',
    };
  }
}
export async function applyUpdate() {
  if (!Updates.isEnabled) throw new Error('Updates are not configured in this build.');
  const result = await Updates.fetchUpdateAsync();
  if (result.isNew) await Updates.reloadAsync();
  else useUpdateStore.setState({ available: false });
}
