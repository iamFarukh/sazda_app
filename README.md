# Sazda

Sazda is a React Native app for prayer times, Quran reading, Qibla and daily worship. The Android and iOS projects share TypeScript code under `src/`.

## Local setup

1. Follow the [React Native environment instructions](https://reactnative.dev/docs/set-up-your-environment). Select Node 24 with `nvm use` and run `npm ci`. The postinstall step applies the versioned fixes in [patches](patches).
2. On a new checkout, copy `.env.example` to `.env` if no local copy exists. Fill in the Firebase and Google client settings for the project. Keep personal configuration local.
3. For Android use JDK 17, SDK platform 37, Build Tools 37.0.0 and NDK 28.2.13676358. For iOS install Xcode, run `bundle install` at the root, then run `bundle exec pod install` inside `ios/`.
4. Start Metro with `npm start`. In another terminal run `npm run android` or `npm run ios`. Rebuild the native app after changing native dependencies or Reanimated static flags.

## Project layout

| Directory | Responsibility |
| --- | --- |
| [src/app](src/app) | App providers and startup dependencies |
| [src/navigation](src/navigation) | Auth flow, five main tabs and their native stacks |
| [src/screens](src/screens) | Auth, onboarding, Home, Quran, Tools and Profile, including screen-specific UI |
| [src/components](src/components) | Shared atoms, molecules and organisms |
| [src/features](src/features) | Prayer calculation, timing cache, widgets and zakat domain logic |
| [src/services](src/services) | API clients, local storage, location, notifications, Firebase sync, Quran, offline downloads and Mushaf |
| [src/store](src/store) | Zustand stores and account scope |
| [src/hooks](src/hooks) and [src/utils](src/utils) | Shared React hooks and reusable helpers |
| [src/theme](src/theme) and [src/assets](src/assets) | Design tokens, fonts and in-app images |
| [src/types](src/types), [src/config](src/config), [src/constants](src/constants) and [src/data](src/data) | Declarations, public configuration, constants and bundled data |
| [assets](assets) | Native launch assets and adhan sounds |
| [android](android) and [ios](ios) | Native build targets, platform integrations and widgets |
| [firebase](firebase) | Firestore rules referenced by firebase.json |
| [__tests__](__tests__) and [__mocks__](__mocks__) | Tests grouped by app, auth, Home, prayer, Quran and Tools, plus shared mocks |
| [docs](docs) | Historical analysis and design references, including Stitch exports and app icon drafts |
| [.agents/skills/sazda-app](.agents/skills/sazda-app/SKILL.md) | Project workflow, design guidance, device profiling and handoff |

Keep a screen's private components and helpers near that screen. Promote reusable UI into shared components, isolate platform and network calls in the corresponding service folder, and put domain rules in features or shared utilities. Add regression tests under the matching test area.

## Verification

```sh
npx tsc --noEmit
npm run lint
npm test -- --runInBand --watchman=false
git diff --check
```

For a standalone Android performance build on a single connected test phone, use `npm run android:perf`. The release variant uses the local debug signing key and is for testing only. See the [device workflow](.agents/skills/sazda-app/references/performance.md) and [latest findings](.agents/skills/sazda-app/references/handoff.md) before comparing measurements.
