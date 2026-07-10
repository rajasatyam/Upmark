import type { ExpoConfig } from 'expo/config';
import { existsSync } from 'node:fs';

const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
const firebaseFile = process.env.GOOGLE_SERVICES_JSON;
const firebaseConfigured = Boolean(firebaseFile && existsSync(firebaseFile));
if (projectId && !/^[0-9a-f-]{36}$/i.test(projectId)) {
  throw new Error('EXPO_PUBLIC_EAS_PROJECT_ID must be the real EAS project UUID.');
}

const config: ExpoConfig = {
  name: 'UpMark',
  slug: 'upmark',
  scheme: 'upmark',
  version: '2.0.0',
  orientation: 'default',
  userInterfaceStyle: 'automatic',
  icon: './assets/images/icon.png',
  android: {
    package: 'app.bdcoe.upmark',
    versionCode: 4,
    adaptiveIcon: { foregroundImage: './assets/images/icon.png', backgroundColor: '#080D18' },
    ...(firebaseConfigured ? { googleServicesFile: firebaseFile } : {}),
    blockedPermissions: [
      'android.permission.RECORD_AUDIO',
      'android.permission.ACCESS_ADSERVICES_AD_ID',
      'com.google.android.gms.permission.AD_ID',
    ],
  },
  plugins: [
    './plugins/with-short-cmake-paths.cjs',
    'expo-router',
    [
      'expo-splash-screen',
      { image: './assets/images/icon.png', imageWidth: 120, backgroundColor: '#080D18' },
    ],
    ['expo-secure-store', { configureAndroidBackup: true }],
    [
      './plugins/with-android-widgets.cjs',
      {
        widgets: [
          {
            name: 'HomeScreenWidgetProvider',
            packageName: 'app.bdcoe.upmark',
            label: 'UpMark attendance',
            description: 'Latest semester attendance and 75% advice',
            minWidth: '250dp',
            minHeight: '180dp',
            targetCellWidth: 4,
            targetCellHeight: 3,
            resizeMode: 'horizontal|vertical',
            updatePeriodMillis: 1800000,
          },
          {
            name: 'HomeScreenWidgetAltProvider',
            packageName: 'app.bdcoe.upmark',
            label: 'UpMark compact',
            description: 'Compact attendance with refresh',
            minWidth: '180dp',
            minHeight: '110dp',
            targetCellWidth: 3,
            targetCellHeight: 2,
            resizeMode: 'horizontal|vertical',
            updatePeriodMillis: 1800000,
          },
        ],
      },
    ],
    ...(firebaseConfigured ? ['@react-native-firebase/app'] : []),
  ],
  runtimeVersion: { policy: 'fingerprint' },
  updates: {
    enabled: Boolean(projectId),
    ...(projectId ? { url: `https://u.expo.dev/${projectId}` } : {}),
    checkAutomatically: 'ON_LOAD',
    fallbackToCacheTimeout: 0,
  },
  extra: { firebaseConfigured, ...(projectId ? { eas: { projectId } } : {}) },
};
export default config;
