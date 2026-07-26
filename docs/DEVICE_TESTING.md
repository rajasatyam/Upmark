# Android verification matrix

Record observed outcomes in `MIGRATION_PROGRESS.md`; do not mark these complete from unit tests alone. A physical Realme RMX3381 on Android API 33 was connected during implementation, alongside an API 37 emulator.

Observed on 2026-11-03: development APK installation, secure-storage startup, real user-entered ERP login and synchronized dashboard passed on the Realme. The remaining matrix below is pending. USB disconnected before extended testing; the emulator shell/install became unresponsive. Screenshots and runtime logs are local ignored artifacts, never repository fixtures.

## Startup and real ERP

1. Install the development build and open through Metro. Confirm cold start, SecureStore/MMKV initialization and no fatal native/JS errors.
2. Enter credentials directly on the device. Confirm semester list, profile and event totals against the ERP portal. Do not capture passwords/tokens in logs, test output or screenshots.
3. Change semesters rapidly; historical data must stay associated with that semester and not overwrite the latest-semester widget.
4. Confirm subject codes, extra lectures, per-date counts, Technical Training (80%) and PDP admission-number-based report.
5. Restart with valid session; restart offline; test expired session when credentials were remembered and when they were not.
6. Sign out while a refresh is active. No late response may repopulate account state, encrypted cache or widgets.

## Offline and lifecycle

After successful synchronization, disconnect the device from the network using its controls. Reopen dashboard, subject, calendar and profile. Data must retain the previous timestamp and display saved/offline state. Reconnect and refresh. Test empty semester/attendance data with contract fixtures in unit tests, not fabricated production responses.

## Widgets

Pin both variants, resize them, tap to open the app and tap refresh. Confirm latest-semester totals, actual sync timestamp, no-auth and offline states. Restart the app/process, reboot and unlock the device, then refresh again. Verify logout removes widget counts. Observe Android periodic scheduling over an extended window; it is deferred scheduling, not an exact timer. See `ANDROID_WIDGETS.md` for architecture and limits.

## Appearance/accessibility/performance

Test narrow and large screens, large system font, light/dark/system theme, every background, reduced motion, navigation gestures and TalkBack labels. Background animation must pause when the app is backgrounded. Scroll an actual full semester through FlashList and inspect frame times in a release/profile build; development timings are not a production-performance benchmark. Record measured values and device conditions rather than claiming optimization from code inspection.

## Release and OTA

With real EAS/Firebase configuration, install a preview APK, check for/download a compatible OTA, test a failed check offline, and verify a changed native fingerprint is handled by a new binary. Test minimum-version update blocking and Play link recovery separately. Test an in-place upgrade from the published Flutter application using the real signing identity; do not uninstall a user's existing app merely to bypass a signature mismatch.
