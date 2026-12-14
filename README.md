# Ismou mobile

The Android apps of Ismou, sharing one Ismou account on the device.

- `apps/artemis`: Artemis, the assistant (`net.ismou.artemis`)
- `packages/platform`: what makes an app a client of its platform app (`@ismou-workspace/mobile-platform`)
- `packages/ui`: the mobile design system (`@ismou-workspace/mobile-ui`)
- `modules/account`, `modules/native-core`: the device's Ismou account, shared by every app

See `docs/cross-app-sign-in.md` for how the account works across apps, and how to add an app.

## Building

Node 26, pnpm 11, JDK 17 and the Android SDK.

```sh
pnpm install
scripts/build-apks.sh          # every app in apps/, into dist/
scripts/build-apks.sh <app>    # one
```
