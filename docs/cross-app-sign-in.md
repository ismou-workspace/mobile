# Signing in across the Ismou Android apps

One sign-in for the phone: the person signs in once, in the **Ismou app** (`net.ismou.workspace`), and every other Ismou app (Artemis, Contacts, …) is signed in. The other apps never sign anyone in themselves: they ask the Ismou app.

## The pieces

- **Ismou app** (`apps/ismou`): the only app that signs in and out. It holds the Android authenticator (`modules/authenticator`), the one OAuth client the core knows (`ismou-mobile`, redirect `net.ismou.workspace:/oauth`) and a screen: the address of the Ismou to sign in to, then the account and a sign-out.
- **The device account** (Android `AccountManager`, type `net.ismou.account`): its password is the OAuth refresh token. Apps signed with the same key can read it.
- **`@ismou-workspace/mobile-account`** (`modules/account`), in every other app: `useIsmouAccount`, `getAccessToken(scope)`, `openIsmou`. No sign-in, no sign-out.
- **`@ismou-workspace/mobile-platform`**: `NativePlatformProvider` (apps with their own API: Artemis) and `NativeAccountProvider` (apps that use the core's API: Contacts) gate the app on the account; `IsmouGate` is the shared screen they show.

## The flow

1. An app finds no account: its home screen shows **Sign in with Ismou** (blue, the core's mark). If the Ismou app isn't installed, it says to install it.
2. The button opens the Ismou app, passing the calling package (`net.ismou.RETURN_TO`).
3. The person gives the address of their Ismou and signs in (browser, PKCE, PAR, `offline_access`). The account is created.
4. The Ismou app brings the calling app back (`returnToApp`, allow-listed packages only: `IsmouApps.APP_PACKAGES`).
5. Back in front, the app looks again (`AppState` active) and opens.

The same path serves an ended sign-in (`SIGN_IN_REQUIRED`) and a missing permission (`CONSENT_REQUIRED`): the gate sends the person to the Ismou app, which signs in again at the same Ismou.

## Tokens

Tokens are minted per `TokenScope` (`ARTEMIS`, `ACCOUNT`, `CONTACTS`; each its audience and permissions) from the refresh token, which rotates: a replayed one revokes the grant. Only `native-core`'s `Tokens` touches them, under one lock.

## The core

The core knows one mobile client, `ismou-mobile`, in `api/src/modules/native-clients/built-in-native-clients.json`. A new app or permission goes there first. Changing the manifest re-enrolls the client: every grant is revoked once, and every phone signs in again.

## Adding an app

1. Add its package to `IsmouApps.APP_PACKAGES` and to the Ismou app's `ismou.apps` texts.
2. Add a `TokenScope` if it calls the core's API, and its permissions to the core's manifest.
3. Wrap it in `NativePlatformProvider` or `NativeAccountProvider` with `renderGate` returning `IsmouGate` with its brand.
4. Sign it with the same key as the others, and give it its own `scheme` (never `net.ismou.workspace`'s).
