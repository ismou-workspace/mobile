# Ismou mobile

The Android apps of Ismou: Drive, Calendar, Contacts and Artemis. Expo (React Native) for the screens, Kotlin for what Android itself calls (the account, sync adapters, the documents provider). One Ismou account on the device, shared by the four apps.

- `apps/drive`: Ismou Drive (`net.ismou.drive`, "Drive" on the home screen, as Calendar and Contacts): its own screens, and the drive in Android's storage (the Files app, every file picker)
- `apps/artemis` (`net.ismou.artemis`): the assistant of the Ismou app Artemis (repository `ismou-workspace/artemis`, beside this one): its conversations, projects, search and settings, talking to Artemis's API with an app token of the device's account. Its contracts come from that repository (`link:../../../artemis/contracts`, private, never published), which Metro watches (`metro.config.js`)
- `apps/calendar`, `apps/contacts` (`net.ismou.calendar`, `net.ismou.contacts`): bridges only (their screen: access, sync; and the account). Android's calendar and contacts apps (Samsung's…) show and edit Ismou's, through sync adapters
- `modules/native-core`: Kotlin shared by the native modules (the core's entity API client, entity models, the account's tokens, the base sync adapter, sync status) and the `IsmouSync` module (`@ismou-workspace/mobile-native-core`)
- `modules/account`: the device's Ismou account: the Android authenticator, sign-in, and its JavaScript API (`@ismou-workspace/mobile-account`)
- `modules/calendar-sync`, `modules/contacts-sync`: the sync adapters (Kotlin only)
- `modules/drive-provider`: the documents provider, and the `IsmouDrive` module the Drive screens use (`@ismou-workspace/mobile-drive-provider`)
- `packages/ui-native`: the apps' design system, the web's `@ismou-workspace/ui` drawn for phones, and the screens they share: sign-in, account, a bridge app's screen (`@ismou-workspace/mobile-ui`)
- `plugins/`: Expo config plugins of the apps; `scripts/build-apks.sh`: the APKs, into `dist/`; `scripts/sync-design-tokens.mjs`: the design system's tokens, from the SDK
- The apps' manifest (`ismou-mobile`) is the core's: every core enrolls it, built in (`api/src/modules/native-clients/built-in-native-clients.json` in the core repository). A change to what the apps ask for goes there first

Each document lives in one repository, never copied: link to it. The platform's documentation is the SDK's: https://github.com/ismou-workspace/sdk/tree/main/docs. Native clients: its `architecture/authentication.md`. This repository's own documentation: `docs/mobile.md`.

## Toolchain

Node 26 LTS (`.node-version`), pnpm 11, JDK 17 and the Android SDK (`ANDROID_HOME`). On this Windows machine Node 26 isn't the default: prefix commands with `$env:PATH="$env:APPDATA\fnm\node-versions\v26.14.0\installation;$env:PATH"` in PowerShell, or `export PATH="$(cygpath -u "$APPDATA")/fnm/node-versions/v26.14.0/installation:$PATH"` in Git Bash.

## Commands

- `pnpm install` (`CI=1 pnpm install --no-frozen-lockfile` after changing dependencies)
- `pnpm typecheck` / `pnpm lint` / `pnpm format`
- `scripts/build-apks.sh [app…]`: prebuilds each app (`apps/<app>/android/`, generated, never edited nor committed) and builds its release APK (arm64) into `dist/`
- `pnpm exec` and `pnpm run` first run an install of their own, which hangs here: run the Expo CLI with `node ../../node_modules/expo/bin/cli` from an app

## UI in one breath

The apps only assemble `@ismou-workspace/mobile-ui` components; anything visual used twice, or missing a feature, goes into `packages/ui-native`, never into a one-off in an app. Its look is the SDK's design system (tokens copied by `scripts/sync-design-tokens.mjs`, never edited by hand), its behaviour that of a good Android app: a drawer opened by a swipe anywhere, one top bar, sheets dragged down to close, native stacks for Back. See `docs/mobile.md` › Screens.

## Good to know

- The four apps must be signed with the same key: Android shares the account between them only then. Release builds are signed with the template's debug key for now (the same in the four). Any app may hold the authenticator Android uses: a change to the account module means rebuilding them all.
- `pnpm-workspace.yaml` uses `nodeLinker: hoisted`, which React Native's Gradle and Metro expect.
- Native builds exceed Windows' path limit from this repository's path: `plugins/with-short-native-builds.js` moves them to `C:\.x\` and has CMake hash the object files' long names (`CMAKE_OBJECT_PATH_MAX=240`: CMake hashes only when the hashed name fits). With it, libraries with C++ of their own (Expo Router, react-native-screens, Reanimated, gesture-handler, SVG, keyboard-controller) build here. A short drive (`subst`) doesn't help: Node resolves it back to the real path, and Gradle refuses to mix the two. The native libraries' versions are in the catalog, the same in every app; an app lists each one itself (autolinking reads only its own `package.json`). pnpm installs optional peers once a lockfile names them: removing such a library means regenerating `pnpm-lock.yaml` from scratch.
- A native module finds `native-core` by the end of its Gradle project name (`mobile-native-core`), whatever autolinking named it.
- The apps are Android only: Biome's `useReactNativePlatformComponents` is off.
- Biome also formats Markdown: run `pnpm format` before `pnpm lint`, docs included.
- The platform's packages come from npm (`@ismou-workspace/*`, versions in `pnpm-workspace.yaml`'s catalog): a change to them goes to the SDK first, is released, then bumped here.
- The GitHub remotes are SHA-256 repositories: a repository created with `git init` must use `--object-format=sha256` to push there.
