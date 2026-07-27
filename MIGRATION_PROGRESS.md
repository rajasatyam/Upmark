# UpMark migration progress

Verification checkpoint: 2026-11-03. Source audit and exact reference revision are recorded in [MIGRATION_AUDIT.md](MIGRATION_AUDIT.md).

## Phase ledger

| Phase | State | Evidence / outstanding work |
|---|---|---|
| 1 — Flutter audit | Source audit completed | All Dart areas and Android integrations inspected; API/sample structure checked. Flutter runtime not executed. |
| 2 — Expo initialization | Implemented; configuration verified | Expo 58, strict TypeScript, dependency check, Doctor 20/20 and Android prebuild passed. |
| 3 — Design/navigation | Implemented; component checks pass | Dark/light theme, protected Router routes, shared controls/rings/FlashList; physical-device login/dashboard rendered. Full screen/accessibility matrix pending. |
| 4 — Authentication | Implemented; tests and live login pass | Actual encoded password grant, SecureStore, single-flight credential renewal, generation guards and durable sign-out. User signed in directly on a physical phone. Live renewal/expiry/logout matrix pending. |
| 5 — ERP integration | Implemented; contract tests pass | Source-verified semester/attendance/profile/training/PDP requests and defensive parsers. Live dashboard, semester metadata and subjects loaded; remaining live report comparisons pending. |
| 6 — Attendance/calculator | Implemented; unit and dashboard checks pass | Exact 75/80% threshold math and invalid/zero/scenario cases tested. Real dashboard counts, percentage and safe-miss advice rendered consistently. |
| 7 — Subject/calendar | Implemented; component checks pass | Subject IDs/codes/events, monthly navigation, subject filter and selected-day details. Individual live routes pending device checks. |
| 8 — Remaining screens | Implemented to evidenced contracts | Technical Training 80% / PDP 75%, profile and Code 39 identity. Assignments/reset expose the verified ERP portal because source provides no functioning APIs. |
| 9 — Customization | Implemented; preferences tested | Four original Lotties, five gradients, light/dark/system and motion/lifecycle preferences. Physical-device Reanimated opacity warning corrected; complete appearance matrix pending. |
| 10 — Native widgets | Implemented; 20 tests pass; native build passes | Both original provider identities, native RemoteViews, manual/background refresh and corrected reproducible plugin. Launcher, Doze, reboot and signed-upgrade tests pending. |
| 11 — Offline/performance | Implemented; cache tests pass | Encrypted account cache, preserved failed-refresh data, credential-free persistence and synchronous logout-safe writes. Airplane-mode restart and release-performance measurements pending. |
| 12 — Updates/tests/build | Local validation and development build pass; release provisioning pending | 142 tests / 12 suites, strict TS, lint, formatting, Expo checks and Android APK. EAS/Firebase/signing/OTA require actual release setup and verification. |

## Observed checks

- Audit completed before React Native implementation; no repository `AGENTS.md` found.
- Source sample structure reconciled event and aggregate counts. Personal sample records were not copied into app code, assets or tests.
- `npm run validate`: TypeScript passed; ESLint passed; **142 tests in 12 suites passed** after the final background-layout edit.
- Test coverage includes attendance edge cases, actual API contracts, request encoding, unauthorized retry, session/logout races, account cache isolation, failed refreshes, widget tasks, preference stores and important screen interactions. Fixtures are synthetic.
- `npm run format:check`: passed. Metro and native plugin JavaScript syntax checks passed.
- `npx expo install --check`: dependencies up to date. `npx expo-doctor`: **20/20 checks passed**.
- `npx expo prebuild --platform android --no-install`: passed. Generated widget providers, XML, manifest and output paths inspected.
- Android Hermes export passed. The final source export is also included in the repository's CI checks.
- Android `:app:assembleDebug` for **arm64-v8a and x86_64**: **BUILD SUCCESSFUL**, 738 tasks. APK: `android/app/build/outputs/apk/debug/app-debug.apk` (generated locally, excluded from Git).
- Windows native build required reproducible `CMAKE_OBJECT_PATH_MAX=240` configuration to hash long generated object paths. A Gradle daemon file-lock failure was resolved using a stopped daemon and `--no-daemon --max-workers=2`. See [release notes](docs/RELEASE.md).
- APK installed on a **Realme RMX3381, Android API 33**. Metro bundled the current app; SecureStore/MMKV initialization reached the login screen. Restarting the development client after restoring its Metro connection resolved an initial blank launcher session.
- User entered credentials directly on that phone and confirmed attendance loaded. A local screenshot independently verified the actual dashboard, current semester, sync timestamp, overall counts/ring, safe-miss advice and subject list. Credentials were not requested in chat or captured. Device screenshots/logs remain outside Git.
- The USB connection dropped before further route/widget/offline checks. The API 37 emulator was listed by ADB but its shell/install calls became unresponsive; no emulator success is claimed.
- npm audit high-severity findings reduced from 7 to **0** with a compatible grpc-js patch override. **46 moderate and 1 low** transitive findings remain; see [release notes](docs/RELEASE.md). This is not a clean dependency-security audit.

## Repository delivery

Target: [Pranay623/UpMark](https://github.com/Pranay623/UpMark), branch `main`. The initial implementation was delivered in 50 nonempty, logical commits using only the configured `Pranay623` author/committer identity, without co-author trailers or imported Flutter history. Commit count, authorship and remote HEAD were verified after push; all GitHub Actions quality steps passed. Subsequent documentation updates retain the same identity. The source reference, sample personal data, credentials, build outputs and raw local verification artifacts are excluded.

The README showcase adds a reviewed, cropped React Native dashboard capture, three separately labeled published-app screenshots, and the official Google Play badge/link. Screenshot provenance is recorded in `docs/screenshots/README.md`. No application code changed for this documentation update.

## Outstanding release requirements

- Create/link real EAS and Firebase projects in the intended accounts; configure the actual project ID and Android client file. OTA and remote minimum-version policy remain intentionally inactive until configured.
- Verify the existing Play App Signing/upload identity and highest published versionCode; these were not supplied. Test a signed in-place upgrade from Flutter.
- Finish physical-device testing of subject/calendar/training/PDP/profile/identity/customization, session renewal/logout, both native widgets, offline cached restart, accessibility and release-build performance.
- Verify widget refresh over an extended scheduling window, Doze and reboot. Approximately 30-minute scheduling is not an exact execution guarantee.
- Run preview/production builds, OTA compatibility/failure checks and forced-update policy checks with real service configuration; review remaining dependency findings before release.

The React Native implementation and local development build are delivered with measured validation above. **Production readiness is not claimed** while the external setup and remaining device/release checks are open.
