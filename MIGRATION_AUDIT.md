# UpMark migration audit

Source: https://github.com/RishabhProg/ERP_app, commit `66ae26245f09f9a26291c4115c0ad4b0e2bb908f`. Audited 2026-11-03. The Flutter checkout is isolated in `.migration/flutter-reference`; it is not part of the React Native application or release artifacts. Findings below are source-verified, not claims of successful live ERP/device execution.

## Existing architecture and inventory

All Dart files under `lib/`, including inactive/commented implementations, were inspected. Android manifests, Kotlin providers/activity, widget layouts/resources, Gradle files, pubspec, update initialization, tests and platform configuration were inspected. The repository uses Flutter BLoC for authentication/profile/attendance/technical training, HTTP repositories, FlutterSecureStorage for credentials, SharedPreferences for appearance, Firebase Remote Config for minimum versions, Firestore side effects, Lottie backgrounds and home_widget native widgets. There are no backend sources.

| Feature/screen | Existing behavior and source | Migration treatment |
|---|---|---|
| Startup/login | `main.dart`, `screens/home_screen.dart`, `splash_screen.dart`, `splashwrapper.dart`; token login, persisted session and password-based re-login | Centralize session restoration, preserve actual re-login contract, bound concurrency |
| Dashboard | Active implementation is `screens/test.dart`, not `dashboard_screen.dart`; semester, overall counts/ring, 75% advice, refresh | Dedicated dashboard and shared derived attendance model |
| Subjects | `attendance_list.dart`; expandable counts and dated P/A events | Virtualized subject list, detail route, code from verified response, calculator |
| Calendar | `drawer/calendar_screen.dart` commented; subject dialog trigger commented; `att_calender.dart` unused | Implement calendar from existing attendance events, dynamic month navigation and selected-day details |
| Technical training | `transport_attendance_screen.dart`, TT bloc/repository; report type 11, **80%** target | Preserve meaning and threshold inside transport/training section |
| PDP attendance | `screens/pdp.dart`; report type 7, profile admission number; navigation only in inactive backup | Expose separate PDP view; preserve real request |
| Profile | `drawer/profile_screen.dart`; personal, academic, contact and family details, logout | Display all verified profile fields with cache/error states |
| E-Identity | `drawer/eidentity_screen.dart`; **Code 39** barcode from username minus last 3 characters | Preserve barcode symbology and identifier rule |
| Assignments | `drawer/assignment_screen.dart`; unconditional empty message | No assignment API/model exists; show honest unavailable state and working ERP portal link |
| Forgot password | Static stub; login link commented out | Working known ERP portal link; no invented reset endpoint |
| Appearance | `customizer/`; Night, Train, Valley and five gradients; Planet asset exists but commented out | Preserve choices, enable Planet, persist stable IDs, light/dark/reduced motion |
| Widgets | Two Kotlin home-screen providers and XML layouts; count/ring, tap and refresh | Native react-native-android-widget providers retaining existing names |
| Updates | Firebase Remote Config `min_required_version`, Play Store redirect | Preserve optional configured Remote Config; add runtime-compatible EAS Update |
| Credits | Footer credits Big Data Centre of Excellence | Retain in settings |

`backup.dart` and its conflicting `Test` class are inactive legacy code. `attendance_repo.dart`, `models/attendance_model.dart`, `overall_attendance_model.dart`, Attendance_bloc files, `attendance_info.dart` and `dashboard_screen.dart` are commented legacy implementations. `customize_screen.dart` is empty. `chart.dart` is unused. These are distinguished from reachable functionality rather than blindly ported.

## Verified API contracts

Base origin: **https://erp.akgec.ac.in**. All application requests below come from executable repository/screen code. No pagination contract is present. Do not invent pagination, reset-password, assignments, refresh-token or compatibility endpoints.

| Method/path | Parameters/body | Response established from source |
|---|---|---|
| POST `/Token` | Form URL encoded: `grant_type=password`, `username`, `password` | `access_token`, `SessionId`, `X-UserId`, `X_Token`, `expires_in` |
| GET `/api/SubjectAttendance` | `userFromClient=0`, `userId=<authenticated X-UserId>` | Array: `semester`, `userId`, optional `courseName`, `batchName` |
| GET `/api/SubjectAttendance/GetPresentAbsentStudent` | `isDateWise=false`, `termId=0`, `userId=<semester userId>`, `y=0` | Object with `attendanceData`, `extraLectures`, and sample-backed `stdSubAtdDetails` |
| GET `/api/User` | `Id=<authenticated X-UserId>`, `val=0`, `val1=0`, `val2=0`, `val3=0` | Profile object described below; PDP additionally reads `admissionNumber` |
| GET `/api/TransportAttendanceReport` | `admissionNumber=<username without final 3 chars>`, `type=11` | Array of `attendanceDate`, `isInAbsent`, optional `remarks` |
| GET `/api/TransportAttendanceReport` | `admissionNumber=<profile.admissionNumber>`, `type=7` | Same dated absence fields; PDP preserves unknown/null status honestly |

References: `repository/auth_repository.dart:8`, `final_attendance_repo.dart:34,87`, `profile_repository.dart:25`, `transport_attendance_repo.dart:12`, `screens/pdp.dart:22,63`.

Protected request headers: `Authorization: Bearer <access_token>`, `Accept: application/json`, `x-wb: 1`, `sessionid: <SessionId>`, `x-contextid: 194`, `x-userid: <X-UserId>`, `x_token: <X_Token>`, `x-rx: 1`, `User-Agent: ERP/1.0`. The legacy PDP request omits `x-rx` and uses JSON content/accept headers. Token POST uses `Content-Type: application/x-www-form-urlencoded`. Existing timeout is 30 seconds. Parameter casing and token response casing matter. The alternate edumarshal origin appears only in commented legacy code and will not be used.

### Authentication/session analysis

The backend uses a password grant. There is **no refresh-token API or token field evidenced**. `splashwrapper.dart:49` re-posts securely stored username/password to `/Token` on expiry. Preserve this as actual credential re-login, with explicit user control of remembering credentials, one shared in-flight request, one retry of an unauthorized request, and no automatic retry loop for rejected passwords. URL-encode form values correctly and never trim passwords. Absolute expiry derives from `expires_in`.

SecureStore owns the session and any opted-in saved password. Axios attaches verified headers only to the configured ERP origin. Logout must cancel requests and clear user query cache, persisted data and widgets, with a generation guard against late responses restoring old data. Offline cached reads may remain available to a restored local account when network renewal fails, with a visible session/offline indicator. Rejected credentials require explicit sign-in.

**Security defect:** `bloc/auth_bloc/auth_bloc.dart:60` uploads the ERP username/password to Firestore `users/{userId}`. `profile_bloc.dart:34` also uploads personal data. These third-party copies are not necessary for attendance and conflict with the no-secret-exposure requirement; they will not be migrated. No credentials were supplied or used during the audit. The checked-in `screens/file.json` contains personal data: only its structural shape and aggregate consistency were inspected; never bundle/copy it into the app or tests.

## Data models and business rules

- Session: access token, session ID, ERP user ID, X token, absolute expiry and username. Tokens stay out of Zustand persistence, query keys, logs and URLs.
- Semester: numeric semester ID, associated ERP user ID, course and batch. Skip invalid rows, deduplicate semester IDs and sort newest first; handle an empty array.
- Attendance event: `subjectId`, `subjectName`, `isAbsent`, `absentDate`; regular plus extra lectures. Fill missing extra names from regular entries/verified subject metadata; preserve nameless events with an explicit label rather than silently dropping classes. Each event counts once, including multiple lectures on one date. Do not deduplicate by date.
- `lib/screens/file.json` confirms `stdSubAtdDetails.studentSubjectAttendance[0].subjects[]` with `id`, `code`, `name`, `totalLeactures`, `presentLeactures`, `absentLeactures`, `percentageAttendance`. Event `subjectId` matches subject `id`, not `actualSubjectId`, in the checked-in sample. Codes can be enriched from this object; never invent them.
- Sample structural consistency check: 31 regular + 12 extra = 43 total, 41 present; overall and summed subject totals also equal 43. Production totals follow the active event-based logic. Summary discrepancies must not silently replace date-based data.
- Profile: first/middle/last name; `smsMobileNumber`, `rollNumber`, `semester`, `sectionName`, `dob`, `address`, `fatherName`, `motherName`, `parentMobileNumber`, `email`; `admissionNumber` is evidenced in PDP. Course and batch come from the correctly selected semester.
- Technical training: one record per trip/session; `isInAbsent`, `attendanceDate`, `remarks`; 80% threshold. Source defaults missing absence to present for type 11; migration will reject malformed statuses instead of overstating attendance. PDP nullable status must remain unknown.
- Calendar: ERP date prefix is a campus calendar date (`YYYY-MM-DD`), including `absentDate` for present events. Do not shift it across days through timezone conversion. Missing/invalid dates must not fabricate a calendar date.
- Identity: username minus last three characters; validate length and Code 39 character set. This is a convenience representation, not a replacement for an official college ID.

For present P, total T, target fraction q: percentage is `100*P/T` when T>0; safe misses = `max(0, floor(P/q)-T)`; required consecutive presents = `max(0, ceil((q*T-P)/(1-q)))`. At 75% use integer arithmetic (`floor((4P-3T)/3)`, `max(0,3T-4P)`) to avoid floating boundary errors. Zero total displays no classes/percentage unavailable rather than fabricated success. A missed-class scenario adds misses to T without changing P. Validate nonnegative safe integer counts and P<=T.

## Android and update integrations

`android/app/build.gradle.kts` confirms namespace/application ID **app.bdcoe.upmark**, Android version **1.2**, versionCode **3**, compile/target SDK 36. `pubspec.yaml` instead says 1.0.0+1; Android Gradle values govern that binary. New build starts at version 2.0.0/code 4, subject to checking the actual Play Console highest code before release. Existing signing credentials are external and must be reused for an in-place Play upgrade.

Provider names: `app.bdcoe.upmark.HomeScreenWidgetProvider` and `app.bdcoe.upmark.HomeScreenWidgetAltProvider`. Preserve these FQCNs where the library supports them. Widget snapshots use `percent`, `present`, `total`; absent/advice are derived. Native layouts/ring drawing and app tap/manual refresh exist. Flutter `widget_background_callback.dart` retrieves latest semester, while foreground dashboard writes whichever semester is selected; migration widgets consistently display latest semester with an explicit label. Existing XML schedules 30-minute broadcasts, but old provider `onUpdate` only redraws cached values: periodic ERP network refresh is missing. Existing solid/glass layouts are effectively identical, so the new compact layout is a deliberate improvement.

Use native widget provider `updatePeriodMillis=1800000`; react-native-android-widget dispatches update work via Android WorkManager/headless JS. Android may defer work, including Doze, battery restrictions and force-stop; no exact 30-minute promise. Manual refresh and widget-add update use the same bounded service. Persist only minimal widget snapshot, show age/offline/auth-required state, and clear it on logout. Preserve the last successful timestamp on failure. Native task timeout is 30 seconds, so combined requests need a shorter budget. Audit generated providers, receivers, manifest, pending intents and layout previews after prebuild. A package's declared peer range alone is insufficient proof of native compatibility.

Remote Config uses **`min_required_version`**, default `1.0.0`, then compares semantic numeric segments and redirects to the verified Play listing. Firebase client project configuration is not provided in the checkout. Configure Firebase only when the application's real configuration is supplied; never invent a Firebase project. EAS project/account and signing are also external requirements. Forced-update checks must tolerate network failures and retain a cached valid minimum. OTA uses a native fingerprint runtime policy; changed native dependencies require a new binary.

## Existing defects/incomplete implementations

1. Password and profile uploads to Firestore; unsafe literal form concatenation; password trimming and pre-success unawaited credential writes.
2. Auth status checks credential presence without expiry; splash/wrapper navigation can repeat during slow login; duplicate bloc creation/requests and nullable forced unwraps.
3. Empty semester list crashes at `.first`; nullable state-copy cannot clear old error; no durable attendance cache, sync time or offline indicators.
4. Technical training safe-miss calculation uses `ceil` instead of `floor`; PDP marks exactly 75% red; unused ring divides by zero.
5. Subject grouping by name can merge different subjects. Extra lectures lacking resolved names are dropped. Some date parsing can crash; disabled calendar bounds end in 2025.
6. Attendance dashboard unnecessarily depends on profile loading; profile can repeatedly fetch empty semesters; historical academic metadata may mix with newest course/batch.
7. Background manager retains old animated config after fade; multiple animated previews; no reduced-motion or lifecycle pausing; unchecked saved index.
8. Widgets can show historical data foreground and latest data after background refresh; errors have no stale/auth indicator. Unused bloc widget method contains hardcoded 85%.
9. Assignment and reset flows have no backend; calendar is disconnected; no production automated test coverage, only template test.
10. Remote Config network work runs before app startup with zero fetch interval; failures/configuration gaps can prevent launch. Signing config reads absent properties without safe build fallback.

## Proposed Expo architecture

`src/app` holds thin Expo Router routes: auth login/recovery, five tabs (dashboard, attendance, calendar, transport/training, profile), subject detail, PDP, identity, assignments, customization and settings. A root provider composes safe areas, gestures, query persistence, session restoration and theme; protected routes are gated on restored account state.

`src/features` owns pure models/parsers/calculations and focused screen logic. `src/services/api` owns Axios and source-grounded ERP methods; `services/auth` owns SecureStore session/re-login concurrency; `services/storage` owns MMKV and versioned persistence; `services/widgets` owns headless snapshots/tasks; `services/updates` owns OTA/Remote Config checks. `src/stores` contains preferences and minimal auth/client state only. TanStack Query owns all server data with user/semester-scoped keys. Common UI, rings, status states and layout live in `src/components`; tokens in `src/theme`.

Cache design: MMKV persisted query successes only, account scope and schema buster, bounded retention, actual `dataUpdatedAt` timestamps, stale-while-revalidate, retry only transient GET failures, cancellation and purge on logout. Sensitive data uses encrypted storage with its key in SecureStore; widgets persist only needed aggregate counts. No raw ERP sample or password in application assets.

Dark-first slate surfaces, restrained mint/blue accents, compact cards, SVG rings, FlashList lists, semantic status text plus color, accessible controls, scalable typography and responsive calendar. A single Lottie background pauses offscreen/in background and respects reduced motion. Static gradient choices remain available.

## Dependency installation plan

Registry/package metadata checked 2026-11-03. Candidate **Expo 58.0.22**, **React 19.3.0**, **React Native 0.88.1**; install via the Expo SDK dependency map, not independent latest versions. Node 24.21.0 satisfies Expo/RN engines. Native build/runtime validation remains required.

| Group | Selected candidate / rule |
|---|---|
| Router / native modules | SDK map: router ~58.0.29, dev-client ~58.0.18, SecureStore ~58.0.2, updates ~58.0.20, application ~58.1.2, haptics ~58.0.7, notifications ~58.1.7 if used |
| UI natives | Reanimated 4.7.1 + Worklets 0.13.0, Gesture Handler ~3.3.0, SVG 15.16.0, Lottie ~7.5.0, FlashList 2.3.2, screens ~4.30.1, safe-area ~5.10.1 |
| Styling | NativeWind 4.2.7 + its css-interop 0.2.7 + Tailwind 3.4.19; do not mix stable v4 setup with NativeWind v5 release candidate |
| Data | Zustand 5.0.16; TanStack Query/persist-client/sync-storage-persister 5.105.3; Axios 1.21.0 |
| Persistence/widgets | MMKV 4.3.2 + Nitro Modules 0.37.1; android-widget 0.26.0 (declares Expo >=54; build proof still required) |
| Other | Lucide 1.67.0, SDK-compatible NetInfo, expo-linear-gradient; Code 39 SVG encoder; conditional Firebase app/Remote Config for existing minimum-version contract |
| Validation | Strict TypeScript, eslint-config-expo ~58.0.4, Prettier, jest-expo ~58.0.13, compatible Jest/RN Testing Library |

Use `expo install` for native mapped dependencies, then `expo install --check`, `expo-doctor`, typecheck, lint and tests. Inspect widget plugin output and test an Android development build before declaring the selected stack compatible. Retain a lockfile. Expo Go cannot validate MMKV or widgets.

## Migration roadmap and verification gates

| Phase | Deliverable | Required evidence |
|---|---|---|
| 1 | This audit, inventory, contracts, architecture and plan | All source areas inspected; sample structure checked; no invented contracts |
| 2 | Expo/TypeScript/config/assets/EAS profiles | Install consistency, strict TS, Expo config |
| 3 | Theme, reusable components, Router and responsive shell | Component checks, navigation/session gates |
| 4 | Secure auth, restore, real re-login and logout | Auth encoding, expiry, concurrent renewal, 401 and logout-race tests |
| 5 | ERP parsers/services and query keys | API request contracts, malformed/empty responses and extra-lecture tests |
| 6 | Dashboard/calculator | Exact threshold/boundary/zero/scenario unit tests |
| 7 | Subjects/details/calendar | Date grouping, per-subject selection, multiple events/day and month boundaries |
| 8 | Training/PDP/profile/identity/remaining routes | Correct type/admission source, Code 39, empty/error states; no fake APIs |
| 9 | Four animations/five gradients/theme preferences | Persistence, lifecycle/reduced motion, asset validation |
| 10 | Two native home widgets | Generated Android inspection, widget task tests, add/tap/refresh/device checks |
| 11 | Persisted offline cache/performance | Account isolation, stale timestamps, airplane-mode reads, device profiling |
| 12 | Updates/testing/release preparation | tsc, lint, tests, doctor, Android build, real login/device/OTA compatibility verification |

Update `MIGRATION_PROGRESS.md` after each phase. Available machine tooling: Node 24.21.0, npm 11.19.0, Git 2.46.2, JDK 25, Android SDK and adb. No Android device/emulator was connected at audit time. Derive required JDK/SDK/NDK from the generated Expo build, not the old Flutter build. Live ERP tests require user login on a device; do not request plaintext credentials. Signing continuity, EAS project identity, Firebase configuration and real-device performance cannot be inferred from source.
