# Ismou mobile

The Android apps of Ismou, sharing one Ismou account on the device:

- **Ismou Drive**: your drive, and the drive in the Files app and every file picker.
- **Ismou Calendar**: your Ismou calendars in your phone's calendar app (Samsung Calendar…), both ways.
- **Ismou Contacts**: your Ismou contacts in your phone's contacts app, both ways.

## Setting up

1. In the core, an administrator enrolls the apps: Administration → Apps → Installed applications, with `native-client.json`.
2. Install the APKs (all signed with the same key).
3. Sign in from any of them with the address of your Ismou; the others are signed in too.
4. In Calendar and Contacts, allow the access they ask for: the sync starts.

## Building

Node 26, pnpm 11, JDK 17 and the Android SDK.

```sh
pnpm install
scripts/build-apks.sh            # all three, into dist/
scripts/build-apks.sh calendar   # one
```

See `docs/mobile.md` for how the account and the syncs work.
