# Ismou mobile

The Android apps of Ismou, sharing one Ismou account on the device.

- `apps/ismou`: Ismou, which signs the phone in and posts its notifications (`net.ismou.workspace`)
- `apps/artemis`: Artemis, the assistant (`net.ismou.artemis`)
- `apps/contacts`: Contacts, in the phone's address book (`net.ismou.contacts`, [docs](docs/contacts.md))
- `apps/pass`: Pass, the passwords, filled in every app (`net.ismou.pass`, [docs](docs/pass.md))
- `packages/platform`: what makes an app a client of its platform app (`@ismou-workspace/mobile-platform`)
- `packages/ui`: the design system, native (`@ismou-workspace/mobile-ui`)
- `modules/`: the device's Ismou account, the notifications, the contacts sync and Pass's vault and services

See [docs/cross-app-sign-in.md](docs/cross-app-sign-in.md) for how the account works across apps, and how to add an app.

## Building

Node 26, pnpm 11, JDK 17 and the Android SDK.

```sh
pnpm install
scripts/build-apks.sh          # every app in apps/, into dist/
scripts/build-apks.sh <app>    # one
```

Test builds are signed with the Android template's debug key. A build to publish needs the release key, kept outside the repository by whoever publishes:

```sh
export ISMOU_KEYSTORE=/absolute/path/ismou-release.jks ISMOU_KEYSTORE_PASSWORD=… ISMOU_KEY_ALIAS=… ISMOU_KEY_PASSWORD=…
RELEASE=1 scripts/build-apks.sh
```

A phone holding builds signed with another key must uninstall them first.
