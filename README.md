<div align="center">
  <img src="assets/images/icon.png" alt="UpMark logo" width="96" />
  <h1>UpMark</h1>
  <p><strong>Your attendance. Clear at a glance.</strong></p>
  <p>Track your classes, understand your progress, and plan ahead.<br />Built for AKGEC students, connected to the college ERP.</p>
  <a href="https://play.google.com/store/apps/details?id=app.bdcoe.upmark">
    <img src="docs/screenshots/google-play-badge.png" alt="Get UpMark on Google Play" width="210" />
  </a>
  <p>
    <a href="https://github.com/Pranay623/UpMark/actions/workflows/quality.yml"><img src="https://github.com/Pranay623/UpMark/actions/workflows/quality.yml/badge.svg" alt="Quality checks" /></a>
    <img src="https://img.shields.io/badge/Expo-58-000020?logo=expo&logoColor=white" alt="Expo 58" />
    <img src="https://img.shields.io/badge/React_Native-0.88-20232A?logo=react&logoColor=61DAFB" alt="React Native 0.88" />
    <img src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white" alt="Strict TypeScript" />
  </p>
  <p>
    <a href="#what-is-upmark">About</a> ·
    <a href="#screenshots">Screenshots</a> ·
    <a href="#what-you-can-do">Features</a> ·
    <a href="#run-locally">Development</a> ·
    <a href="docs/RELEASE.md">Release guide</a>
  </p>
</div>

## What is UpMark?

UpMark brings your college attendance into one easy-to-read app. Sign in with your existing ERP account to see your overall percentage, subject-wise records, and the classes you need to attend to stay on track. The attendance calculator turns the 75% rule into a practical answer: **how many classes can you miss, or how many do you need to attend?**

It also brings together an attendance calendar, Technical Training and PDP records, student profile, E-Identity, and customizable backgrounds. Native Android home-screen widgets keep attendance within reach.

**[Download UpMark from Google Play →](https://play.google.com/store/apps/details?id=app.bdcoe.upmark)**

> The Play Store link opens the published UpMark app. This repository contains its React Native / Expo rebuild; the published version and the rebuild have different interfaces. See the [migration progress](MIGRATION_PROGRESS.md) for what has been verified and what remains before release.

## Screenshots

### React Native preview

A real capture of this repository's development build, after signing in to the ERP on an Android phone. Cropped to remove personal identifiers and the development overlay; attendance values are unchanged.

<p align="center">
  <a href="docs/screenshots/react-native-dashboard.webp">
    <img src="docs/screenshots/react-native-dashboard.webp" alt="React Native UpMark dashboard showing the attendance ring, present and absent counts, 75 percent advice, and subject progress" width="340" />
  </a>
</p>
<p align="center"><sub>Overall attendance · actionable 75% advice · subject progress</sub></p>

### Published app on Google Play

These screenshots come from the current Play Store listing and show the published app's interface. They are separate from the React Native preview above.

<table>
  <tr>
    <td align="center"><strong>Subject attendance</strong></td>
    <td align="center"><strong>Technical Training</strong></td>
    <td align="center"><strong>Home-screen widgets</strong></td>
  </tr>
  <tr>
    <td><a href="docs/screenshots/play-subject-attendance.webp"><img src="docs/screenshots/play-subject-attendance.webp" alt="Published UpMark app: detailed subject attendance and dated records" width="240" /></a></td>
    <td><a href="docs/screenshots/play-technical-training.webp"><img src="docs/screenshots/play-technical-training.webp" alt="Published UpMark app: Technical Training attendance percentage and history" width="240" /></a></td>
    <td><a href="docs/screenshots/play-home-widgets.webp"><img src="docs/screenshots/play-home-widgets.webp" alt="Published UpMark app: Android home-screen attendance widgets" width="240" /></a></td>
  </tr>
</table>

<sub>Tap any screenshot to view it larger. [Image sources and capture notes](docs/screenshots/README.md).</sub>

## What you can do

| Feature | How it helps |
|---|---|
| **Attendance at a glance** | See overall percentage, present/absent/total classes, semester selection, and the last successful sync. |
| **Plan around 75%** | Calculate safe absences, consecutive classes needed, and the effect of missing additional classes. |
| **Understand each subject** | Review subject names, codes, individual percentages, and dated attendance records. |
| **Explore the calendar** | Browse months, filter by subject, and inspect the classes recorded on a selected date. |
| **Track training and PDP** | Keep Technical Training attendance at its source-defined 80% target and PDP at 75%. |
| **Check from your home screen** | Use two native Android widgets with attendance rings, statistics, refresh, and tap-to-open actions. Android may defer scheduled background updates. |
| **Keep saved records available** | Read previously synchronized information offline, with its original timestamp and visible stale/offline state. |
| **Make it yours** | Choose light, dark, or system theme; Night, Valley, Train, or Planet animations; and five gradient backgrounds. Motion preferences are supported. |
| **Keep student essentials together** | Access profile details and the source-compatible Code 39 E-Identity. |

Assignments and password recovery link to the known ERP portal. The supplied application has no working API contracts for these flows, so the rebuild does not invent assignment data or a password-reset service.

## Built with

| Area | Technology |
|---|---|
| App & navigation | React Native · Expo 58 · Expo Router · strict TypeScript |
| State & networking | Zustand · TanStack Query · Axios |
| Interface | NativeWind · Reanimated · Gesture Handler · SVG · Lucide · FlashList · Lottie |
| Persistence | Expo SecureStore · encrypted MMKV query cache |
| Android & delivery | react-native-android-widget · Hermes · EAS Build · EAS Update |

### Data handling

ERP credentials go directly to the college ERP. Session tokens and optionally remembered credentials are stored in SecureStore. The rebuild does not retain the original app's Firestore password/profile uploads, and Firebase Analytics collection is disabled.

Cached records are encrypted and scoped to the signed-in account. Failed refreshes retain their previous synchronization time; signing out clears account data and widget values. Widgets persist a minimal attendance summary, not passwords, tokens, or profile records.

## Run locally

**Prerequisites:** Node 24 LTS, the Android SDK, and a JDK compatible with Gradle 9.4.1. This app needs an **Expo development build** for MMKV and native widgets; Expo Go is insufficient.

```sh
npm ci
npx expo prebuild --platform android
npm run android
```

To start the development server again later:

```sh
npm start
```

For a USB-connected Android phone, enable USB debugging, authorize the computer, and forward Metro's port:

```sh
adb -d reverse tcp:8081 tcp:8081
```

Use `adb -s <device>` when selecting another device. Sign in directly in the app with your real ERP account; keep credentials out of source, environment files, screenshots, and issue reports.

[`.env.example`](.env.example) lists configuration values. The ERP origin defaults to the source-confirmed `https://erp.akgec.ac.in`. EAS and Firebase need your actual project configuration; the [release guide](docs/RELEASE.md) covers setup, signing continuity, APK/AAB commands, and OTA compatibility. `EXPO_PUBLIC_*` values are included in the app and must never contain secrets.

## Quality & release status

The migration checkpoint passed **142 tests across 12 suites**, strict TypeScript, ESLint, formatting, Expo Doctor's **20 checks**, and Android bundle export. The Android development APK built for arm64-v8a and x86_64. Real ERP login and the synchronized dashboard were verified on a Realme Android 13 phone.

Extended device testing, widget lifecycle/offline verification, release-performance measurements, EAS/Firebase provisioning, signing, and production OTA checks remain open. Remaining transitive dependency findings are documented in the [release guide](docs/RELEASE.md). **This is not a production-readiness claim.** The [progress ledger](MIGRATION_PROGRESS.md) records the evidence and remaining work.

```sh
npm run validate
npm run format:check
npx expo install --check
npx expo-doctor
npx expo export --platform android
```

Tests use synthetic fixtures and cover attendance boundaries, ERP parsing and requests, login encoding, session renewal/logout races, account-isolated caching, widget tasks, preferences, and important screen interactions. [GitHub Actions](https://github.com/Pranay623/UpMark/actions/workflows/quality.yml) runs the quality checks on pushes and pull requests.

<details>
<summary><strong>Explore the architecture</strong></summary>

| Location | Responsibility |
|---|---|
| `src/app` | Thin Expo Router screens and protected navigation |
| `src/components` | Shared controls, attendance views, layout, and rings |
| `src/features` | Attendance calculations, identity, and appearance logic |
| `src/services/api` | Source-verified ERP requests and defensive parsers |
| `src/services/auth` | Secure session restoration and credential re-login |
| `src/services/storage` | Preference storage and encrypted private cache |
| `src/services/query` | Account-scoped server state and cache persistence |
| `src/services/widgets` | Native widget rendering, snapshots, and background tasks |
| `src/services/updates` | Compatible OTA and optional minimum-version policy |
| `src/stores` | Client preferences and non-sensitive authentication state |
| `plugins` | Reproducible Android native configuration |

Zustand owns client state; TanStack Query owns server data. The ERP supports credential re-login, not an evidenced refresh-token endpoint. Generated native folders are recreated through Expo prebuild. The Flutter reference, personal source samples, local verification artifacts, and credentials are excluded from Git and EAS uploads; only the reviewed screenshots above are published.

</details>

## Project documentation

- [Migration audit](MIGRATION_AUDIT.md) — original features, verified API contracts, and architecture decisions.
- [Migration progress](MIGRATION_PROGRESS.md) — completed implementation, observed checks, and remaining work.
- [Android widgets](docs/ANDROID_WIDGETS.md) — native providers, refresh scheduling, and lifecycle behavior.
- [Device testing](docs/DEVICE_TESTING.md) — real-device, offline, accessibility, and performance verification.
- [Release guide](docs/RELEASE.md) — EAS, Firebase, signing, APK/AAB builds, and OTA updates.

---

<p align="center"><strong>Make every class count.</strong><br /><a href="https://play.google.com/store/apps/details?id=app.bdcoe.upmark">Get UpMark on Google Play</a></p>
