# Ismou mobile

The Android apps of Ismou, sharing one Ismou account on the device. Starting afresh: no app yet, only the shared account (`modules/account`, `modules/native-core`).

See `docs/cross-app-sign-in.md` for how the account works across apps, and how to add an app.

## Building

Node 26, pnpm 11, JDK 17 and the Android SDK.

```sh
pnpm install
scripts/build-apks.sh          # every app in apps/, into dist/
scripts/build-apks.sh <app>    # one
```
