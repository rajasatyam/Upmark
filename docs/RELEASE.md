# Android build, EAS and update setup

The user confirmed that EAS and Firebase projects must be created new. No project IDs, Firebase configuration, signing credentials or live remote policy have been fabricated.

## EAS project

Sign in to the intended Expo organization/account, then create/link its UpMark project:

```sh
npx eas-cli login
npx eas-cli init
```

Record the returned project UUID as `EXPO_PUBLIC_EAS_PROJECT_ID` in the local development environment and in the relevant EAS build/update environments. `app.config.ts` reads this value to set `extra.eas.projectId` and `https://u.expo.dev/<projectId>`. Without it, EAS OTA is explicitly disabled. Set the same value for build and update commands. No Expo project has been created by this implementation.

## Firebase minimum supported version

Create a Firebase project in the intended account. Register an Android app with package `app.bdcoe.upmark`, download its real `google-services.json`, and set `GOOGLE_SERVICES_JSON` to its absolute local path. On EAS use a **file** environment variable of the same name so its value is a file path during the build. Keep this file outside Git; it identifies the project, but it is not a service-account credential and does not authorize administration.

Create and publish the Remote Config parameter `min_required_version`, initially `2.0.0` for this implementation. It accepts numeric versions such as `2`, `2.0`, `2.0.1`. The source used this same key. Checks cache a valid policy, normally fetch at most hourly, and fail gracefully offline. A higher minimum shows an update screen linked to the existing package's Play listing. Test a forced policy on an isolated Firebase/EAS environment before changing production users' minimum.

Firebase initialization is conditional on the actual file existing at config evaluation time. Changing Firebase projects/configuration requires a new native build. Do not send ERP credentials to Firebase. Firestore is not used; Analytics automatic collection is disabled.

## APK / AAB commands

`eas.json` contains separate channels and profiles:

```sh
# Native development APK; requires Metro for the application bundle
npx eas-cli build --platform android --profile development

# Standalone internal-distribution APK
npx eas-cli build --platform android --profile preview

# Play-distribution AAB
npx eas-cli build --platform android --profile production

# Compatible JS/assets only; this publishes to the selected channel
npx eas-cli update --channel preview --message "Describe the validated change"
npx eas-cli update --channel production --message "Describe the validated change"
```

Publication and Play submission have not been performed. Review the build and channel before executing publish/submit commands. The runtime uses Expo's native **fingerprint** policy. An update with a different native fingerprint is not a substitute for a new binary. Native dependency changes, plugin/config changes, SDK upgrades and Firebase native configuration all require rebuilding.

Local Windows development APK after prebuild:

```powershell
$env:ANDROID_HOME = 'C:\Users\pranay\AppData\Local\Android\Sdk'
Set-Location android
.\gradlew.bat :app:assembleDebug '-PreactNativeArchitectures=arm64-v8a,x86_64' --no-daemon --max-workers=2
```

The output path is `android/app/build/outputs/apk/debug/app-debug.apk`. A local standalone release-mode APK can be produced with `:app:assembleRelease`, but the generated template's debug signing is **not** the production signing identity. Use EAS credential management for an actual release.

The development APK was built successfully for arm64-v8a and x86_64 on Windows with JDK 25 and Gradle 9.4.1, and installed on a Realme Android 13 phone. `plugins/with-short-cmake-paths.cjs` sets `CMAKE_OBJECT_PATH_MAX=240` so CMake hashes long generated Gesture Handler object paths before Ninja reaches the Windows path limit. A smaller value of 180 left insufficient space for hashing in this workspace. Keep the project path reasonably short. If Gradle reports a locked generated archive, stop this project's Gradle daemon before retrying with `--no-daemon`; do not delete unrelated caches or processes.

SDK/runtime warnings still require release-build review: the installed SDK emitted enum/R8 compatibility warnings for Expo Crypto/Haptics, and an upstream dependency emitted an ImageBackground deprecation warning. The debug build and live login succeeded; neither establishes that every release-minified path is validated. Firebase's no-default-options startup warning is expected while its new project configuration is absent; the application's remote policy service remains disabled in that state.

## Signing and version continuity

The Flutter repository establishes Android versionName `1.2` and code `3`. This project starts at version `2.0.0` / code `4`; EAS production uses remote version management and auto-increment. Check the actual highest Play Console versionCode before initializing the remote counter. Repository code 3 is not evidence that 3 is the latest published code.

An update to the existing app must use the existing Play App Signing setup and correct upload key. Do not generate a replacement production signing identity for an existing listing. Use `eas credentials --platform android` to import/manage the appropriate upload credentials in the intended Expo account; do not commit keystores, passwords or service-account JSON.

The first React Native login requires fresh sign-in. FlutterSecureStorage/SharedPreferences binary formats have not been silently reinterpreted as SecureStore/MMKV. Original Android widget provider class names are retained, but an in-place signed Flutter-to-React-Native upgrade must still be tested on a device.

## Dependency audit

The initial npm audit found 7 high-severity transitive findings originating in an old `@grpc/grpc-js` under the Firebase web dependency tree. A same-major override to 1.14.7 removed all 7. Current remaining findings are 46 moderate tooling/dependency-chain reports around glob/minimatch and one low deepmerge report. The registry offered incompatible major downgrades for Expo/Jest rather than compatible fixes; `npm audit fix --force` was not used. These remaining findings require tracked dependency review before production release. Their existence is not a claim that ERP requests are affected; neither is it a clean security-audit claim.
