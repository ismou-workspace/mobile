# Ismou mobile

The Android apps of Ismou, sharing the device's Ismou account: sign in from one, all are signed in. Expo (React Native) for the screens, Kotlin for what Android itself calls.

- `apps/`: the apps. Each one is an Expo app, Android only, light only, `net.ismou.<name>`: screens only
  - `apps/ismou`: Ismou (`net.ismou.workspace`), the only app that signs the device in and out: the Android authenticator, the OAuth client the core knows, an address field then the account. The others ask it
  - `apps/artemis`: Artemis, the assistant (`net.ismou.artemis`). Its data (calls, hooks, answer streams) is Artemis's own client, `@ismou-workspace/artemis-contracts/client`, shared with its web client: never rewritten here. Its icons and splash come from the suite's mark (`scripts/brand-assets.mjs`)
- `packages/platform`: `@ismou-workspace/mobile-platform`, what makes an app a client of its platform app, as `PlatformProvider` does a web page: `createNativeTransport` (the app's address from the core, the device account's session as a Bearer token, one retry on a `401`, streams through `expo/fetch`, uploads through `XMLHttpRequest`), `NativePlatformProvider` and `NativeAccountProvider` (the account's gate, the app session, its language, live updates while the app is in front), `IsmouGate` (the shared "Sign in with Ismou" screens), `useAppImage`
- `packages/ui`: `@ismou-workspace/mobile-ui`, the mobile design system: the app's primary from the suite's palette (`ThemeProvider`), neutral greys, Geist, Phosphor icons, and the components (top bar, sheets, rows, fields, buttons); rich content behind entry points of their own (`./markdown`, `./charts`, `./diagram`)
- `modules/authenticator`: the Android authenticator, the sign-in and sign-out (`@ismou-workspace/mobile-authenticator`), used by the Ismou app only
- `modules/account`: what the other apps use of the device's Ismou account: read it, mint tokens, open the Ismou app (`@ismou-workspace/mobile-account`)
- `modules/native-core`: Kotlin shared by the native modules (the account's tokens, the core's entity API client, sync helpers) and the `IsmouSync` module (`@ismou-workspace/mobile-native-core`)
- `plugins/with-short-native-builds.js`: the Expo config plugin every app needs on Windows (below); `scripts/build-apks.sh`: the APKs, into `dist/`
- The apps' OAuth client (`ismou-mobile`, redirect `net.ismou.workspace:/oauth`) is the Ismou app's, the only one the core knows: every core enrolls it, built in (`api/src/modules/native-clients/built-in-native-clients.json` in the core repository). A new permission goes there first

How the shared sign-in works, and what a new app must do: `docs/cross-app-sign-in.md`. Read it before adding an app.

Each document lives in one repository, never copied: link to it. The platform's documentation is the SDK's: https://github.com/ismou-workspace/sdk/tree/main/docs. Native clients: its `architecture/authentication.md`.

## Toolchain

Node 26 LTS (`.node-version`), pnpm 11, JDK 17 and the Android SDK (`ANDROID_HOME`). On this Windows machine Node 26 isn't the default: prefix commands with `$env:PATH="$env:APPDATA\fnm\node-versions\v26.14.0\installation;$env:PATH"` in PowerShell, or `export PATH="$(cygpath -u "$APPDATA")/fnm/node-versions/v26.14.0/installation:$PATH"` in Git Bash.

## Commands

- `pnpm install` (`CI=1 pnpm install --no-frozen-lockfile` after changing dependencies)
- `pnpm typecheck` / `pnpm lint` / `pnpm format`
- `scripts/build-apks.sh [app…]`: prebuilds each app (`apps/<app>/android/`, generated, never edited nor committed) and builds its release APK (arm64) into `dist/`
- `pnpm exec` and `pnpm run` first run an install of their own, which hangs here: run the Expo CLI with `node ../../node_modules/expo/bin/cli` from an app

## UI

The apps only assemble `@ismou-workspace/mobile-ui`: anything visual used twice goes into it, never into a one-off in an app. Text goes through its `Text` (Geist, by weight), colours through `useColors()`, icons are Phosphor's (regular at rest, fill when active). Texts come from the app's translations (`createMessagesHook`) over the platform's shared ones (`@ismou-workspace/translations`), in the account's language.

## Good to know

- Every app must be signed with the same key: Android shares the account between them only then. Release builds are signed with the template's debug key for now (the same in all). Only the Ismou app holds the authenticator.
- `pnpm-workspace.yaml` uses `nodeLinker: hoisted`, which React Native's Gradle and Metro expect.
- Native builds exceed Windows' path limit from this repository's path: `plugins/with-short-native-builds.js` moves them to `C:\.x\` and has CMake hash the object files' long names (`CMAKE_OBJECT_PATH_MAX=240`: CMake hashes only when the hashed name fits). A short drive (`subst`) doesn't help: Node resolves it back to the real path, and Gradle refuses to mix the two. Native libraries' versions go in the catalog, the same in every app; an app lists each one itself (autolinking reads only its own `package.json`). pnpm installs optional peers once a lockfile names them: removing such a library means regenerating `pnpm-lock.yaml` from scratch.
- A native module finds `native-core` by the end of its Gradle project name (`mobile-native-core`), whatever autolinking named it.
- The apps are Android only: Biome's `useReactNativePlatformComponents` is off.
- Biome also formats Markdown: run `pnpm format` before `pnpm lint`, docs included.
- The platform's packages come from npm (`@ismou-workspace/*`, versions in `pnpm-workspace.yaml`'s catalog): a change to them goes to the SDK first, is released, then bumped here.
- The GitHub remotes are SHA-256 repositories: a repository created with `git init` must use `--object-format=sha256` to push there.
