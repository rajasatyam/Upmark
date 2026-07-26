# UpMark

Android-first React Native application built with Expo 58, TypeScript, Expo Router, Zustand and TanStack Query. The Flutter source was audited before implementation; see [MIGRATION_AUDIT.md](MIGRATION_AUDIT.md) for verified ERP contracts and [MIGRATION_PROGRESS.md](MIGRATION_PROGRESS.md) for current verification status.

## Run locally

Use Node 24 LTS, the Android SDK, and a JDK compatible with Gradle 9.4.1. The development build uses native MMKV, widgets and Firebase modules and cannot run in Expo Go.

```sh
npm ci
npx expo prebuild --platform android
npm run android
npm start
```

For a USB-connected phone, enable USB debugging and accept its computer authorization prompt. `adb reverse tcp:8081 tcp:8081` connects the phone to Metro. When multiple devices are connected, use `adb -d` for the physical phone or `adb -s <device>` explicitly. Sign in using the real ERP credentials directly in the app; never put them in source, environment files, issue reports or test fixtures.

`.env.example` documents the only configuration values. The ERP origin defaults to the source-confirmed `https://erp.akgec.ac.in`. Expo inlines `EXPO_PUBLIC_*` into the binary: these variables must never contain credentials or signing secrets.

## Checks

```sh
npm run typecheck
npm run lint
npm test
npm run format:check
npx expo install --check
npx expo-doctor
npx expo export --platform android
```

Tests use synthetic fixtures only. They cover exact attendance thresholds, parsing, verified request contracts, login form encoding, single-flight credential re-login, logout races, persisted cache isolation, widget lifecycle, calendar and key screen interactions. They do not substitute for live ERP and Android tests.

## Application structure

- `src/app`: thin Expo Router routes and protected navigation.
- `src/components`: shared accessible controls, attendance views and SVG rings.
- `src/features`: attendance math, identity and animated customization.
- `src/services/api`: actual ERP endpoints, headers and defensive parsers.
- `src/services/auth`: SecureStore-backed session manager and password-grant renewal.
- `src/services/storage`: appearance MMKV plus encrypted private query cache.
- `src/services/query`: account-scoped keys, retries and synchronous cache persistence.
- `src/services/widgets`: real Android RemoteViews, tasks and minimal snapshots.
- `src/services/updates`: EAS OTA and optional Firebase minimum-version policy.
- `src/stores`: client preferences and non-sensitive authentication state.
- `plugins`: reproducible native widget configuration.

The active Flutter Technical Training report is retained at 80%; academic attendance and PDP use 75%. A dated record is a class/session, so multiple events on one date remain distinct. Assignments and password recovery had no backend contracts in the provided repository: those routes provide truthful information and access to the known ERP portal.

Session tokens and opted-in saved credentials stay in SecureStore. Password re-login uses the actual `/Token` grant; there is no invented refresh-token endpoint. No Firestore password/profile upload is retained. Firebase Analytics is a Remote Config package peer but collection is explicitly disabled in `firebase.json`.

Offline data retains its original synchronized timestamp. Query cache data is encrypted, versioned and account-scoped; failed refreshes retain previous data, while logout purges it. A durable sign-out marker prevents credential restoration if secure deletion is interrupted or fails. Widget storage contains only aggregate counts, an account identifier and sync status.

The original Flutter reference and sample containing personal data remain under ignored `.migration/` and are excluded from EAS uploads. Generated Android/iOS folders are recreated from config; do not make unreproducible manual native edits.

See [release setup](docs/RELEASE.md), [native widget configuration](docs/ANDROID_WIDGETS.md), and [device verification](docs/DEVICE_TESTING.md).
