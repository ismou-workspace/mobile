# Ismou mobile

The Android apps of Ismou, starting afresh: no app yet. What stays is the device's Ismou account, shared by every app: sign in from one, all are signed in. Expo (React Native) for the screens, Kotlin for what Android itself calls.

- `apps/`: the apps (none yet). Each one is an Expo app, Android only, `net.ismou.<name>`
- `modules/account`: the device's Ismou account: the Android authenticator, sign-in, and its JavaScript API (`@ismou-workspace/mobile-account`)
- `modules/native-core`: Kotlin shared by the native modules (the account's tokens, the core's entity API client, sync helpers) and the `IsmouSync` module (`@ismou-workspace/mobile-native-core`)
- `plugins/with-short-native-builds.js`: the Expo config plugin every app needs on Windows (below); `scripts/build-apks.sh`: the APKs, into `dist/`
- The apps' OAuth client (`ismou-mobile`) is the core's: every core enrolls it, built in (`api/src/modules/native-clients/built-in-native-clients.json` in the core repository). A new app, or a new permission, goes there first

How the shared sign-in works, and what a new app must do: `docs/cross-app-sign-in.md`. Read it before adding an app.

Each document lives in one repository, never copied: link to it. The platform's documentation is the SDK's: https://github.com/ismou-workspace/sdk/tree/main/docs. Native clients: its `architecture/authentication.md`.

## Toolchain

Node 26 LTS (`.node-version`), pnpm 11, JDK 17 and the Android SDK (`ANDROID_HOME`). On this Windows machine Node 26 isn't the default: prefix commands with `$env:PATH="$env:APPDATA\fnm\node-versions\v26.14.0\installation;$env:PATH"` in PowerShell, or `export PATH="$(cygpath -u "$APPDATA")/fnm/node-versions/v26.14.0/installation:$PATH"` in Git Bash.

## Commands

- `pnpm install` (`CI=1 pnpm install --no-frozen-lockfile` after changing dependencies)
- `pnpm typecheck` / `pnpm lint` / `pnpm format`
- `scripts/build-apks.sh [app…]`: prebuilds each app (`apps/<app>/android/`, generated, never edited nor committed) and builds its release APK (arm64) into `dist/`
- `pnpm exec` and `pnpm run` first run an install of their own, which hangs here: run the Expo CLI with `node ../../node_modules/expo/bin/cli` from an app

## Good to know

- Every app must be signed with the same key: Android shares the account between them only then. Release builds are signed with the template's debug key for now (the same in all). Any app may hold the authenticator Android uses: a change to the account module means rebuilding them all.
- `pnpm-workspace.yaml` uses `nodeLinker: hoisted`, which React Native's Gradle and Metro expect.
- Native builds exceed Windows' path limit from this repository's path: `plugins/with-short-native-builds.js` moves them to `C:\.x\` and has CMake hash the object files' long names (`CMAKE_OBJECT_PATH_MAX=240`: CMake hashes only when the hashed name fits). A short drive (`subst`) doesn't help: Node resolves it back to the real path, and Gradle refuses to mix the two. Native libraries' versions go in the catalog, the same in every app; an app lists each one itself (autolinking reads only its own `package.json`). pnpm installs optional peers once a lockfile names them: removing such a library means regenerating `pnpm-lock.yaml` from scratch.
- A native module finds `native-core` by the end of its Gradle project name (`mobile-native-core`), whatever autolinking named it.
- The apps are Android only: Biome's `useReactNativePlatformComponents` is off.
- Biome also formats Markdown: run `pnpm format` before `pnpm lint`, docs included.
- The platform's packages come from npm (`@ismou-workspace/*`, versions in `pnpm-workspace.yaml`'s catalog): a change to them goes to the SDK first, is released, then bumped here.
- The GitHub remotes are SHA-256 repositories: a repository created with `git init` must use `--object-format=sha256` to push there.
