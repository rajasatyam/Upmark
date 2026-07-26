# Android home-screen widgets

The application uses `react-native-android-widget` 0.26.0 native RemoteViews, not mounted in-app React Native components. `src/services/widgets/AttendanceWidget.tsx` uses its supported native primitives and an SVG progress ring. Both a full attendance summary and a compact layout are registered.

## Native configuration

Use `widgetPluginOptions` from `plugins/widget-options.ts` with the local `plugins/with-android-widgets.cjs` Expo config plugin. This adapter uses the same native widget library. The providers retain the Flutter component identities:

- `app.bdcoe.upmark.HomeScreenWidgetProvider`
- `app.bdcoe.upmark.HomeScreenWidgetAltProvider`

Keeping the application package, signing identity and these provider names allows existing launcher placements to remain associated with the upgraded app. Flutter Secure Storage is not automatically compatible with Expo SecureStore: users must sign in again after the framework migration. Before that, the new widgets display a sign-in message.

The config plugin generates provider Java classes, AppWidget XML metadata and manifest receivers. The library supplies a WorkManager worker and native image provider. All custom configuration must be reproducible through prebuild; do not hand-edit generated files. The initial Flutter dimensions were too short for its layout; new widgets have appropriate minima and additionally adapt to compact dimensions when an existing launcher preserves a smaller placement.

The local adapter corrects a verified upstream 0.26.0 path defect: Expo supplies `modRequest.platformProjectRoot = <project>/android`, but the upstream plugin appends `android/app`, generating into `<project>/android/android/app`. The adapter writes into `platformProjectRoot/app`. It deliberately rejects preview-image, configuration-activity and custom-font options until those paths are implemented. Reassess the adapter when upgrading the widget package.

`index.ts` imports the registration module before Expo Router. Headless task code imports service modules only and does not require mounting the React tree. Widget components intentionally avoid hooks and React Compiler transformations.

## Refresh and scheduling

Both provider configurations set `updatePeriodMillis: 1800000`. Android delivers periodic widget update broadcasts approximately every 30 minutes. The library's provider enqueues WorkManager work to invoke the registered JavaScript handler. Work is expedited on Android 12+ where quota allows, otherwise it runs as normal work. Doze, battery restrictions, force-stop and launcher behavior may defer or prevent updates; exact 30-minute execution is not promised.

A manual refresh action uses the same service. App foreground synchronization writes the latest semester's real summary and updates both providers. Concurrent widget instances share one in-flight refresh, and requests share a 24-second cancellation deadline to fit within the library's 30-second headless task budget. Widgets always use the latest semester, matching the original Flutter background callback. Historical semester selections in the application must not overwrite this summary.

The service handles additions, updates, resizing, removal and manual refresh. Tapping the body opens the app through the native `OPEN_APP` action. Settings can use `pinWidget('detailed' | 'compact')`; a true return means the launcher accepted the request, not that the user confirmed placement. Unsupported launchers require adding from their widget picker.

No duplicate repeating timer or foreground service is needed. Rendering-only resizes do not fetch ERP data. There is no widget work after deletion beyond Android's removal callback.

## Data and lifecycle

`upmark.widget.snapshot.v1` in the preferences MMKV stores only schema version, account scope ID, present/total counts, status and timestamps. It contains no ERP token, password, username, profile, or per-class records. Sensitive authentication remains in the centralized SecureStore-backed service.

The widget recalculates attendance advice using the same tested calculator as the app. Zero classes have an undefined percentage and are shown as a dash. It never substitutes example attendance values. A failure preserves the last successful synchronization timestamp. Offline, stale, loading and authentication-required states are explicit. Data older than one hour is labeled outdated; the exact last successful sync date/time is always retained for cached data. A process killed while refreshing cannot leave a permanent loading message.

Call `clearWidgets()` at logout and account replacement. It aborts in-flight work, invalidates its generation and removes persisted values. Data is also scoped against the active account at native rendering time. Late network responses cannot restore a logged-out account's summary. Older rehydrated foreground queries cannot overwrite a newer widget snapshot.

## Required verification

Static tests cover cache corruption, account changes, empty attendance, loading expiry, stale timestamps and SVG boundaries. Device verification must additionally cover:

1. Install the Android development build; add both widgets from Settings and launcher.
2. Sign in, compare both widgets with the latest-semester dashboard and actual ERP response.
3. Tap refresh and body; resize each widget including old 3×2 placements and large system fonts.
4. Switch themes; verify ring, labels, statistics and accessibility labels.
5. Disconnect networking; verify cached counts and unchanged last-sync time.
6. Expire credentials; verify explicit sign-in requirement and successful re-login where remembered credentials are enabled.
7. Logout while refresh is running; ensure all instances clear and remain cleared.
8. Reboot, background, enter Doze and resume; check update behavior without assuming exact timing.
9. Upgrade a signed Flutter installation; check provider continuity and required one-time sign-in.

These device results must be recorded separately from TypeScript, unit tests and a successful native build.
