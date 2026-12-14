# Cross-app sign-in

Every Ismou Android app shares **one Ismou account on the device**: sign in from any app and all of them are signed in; sign out from any and all are signed out. The code that does it is already here, in `modules/account` (`@ismou-workspace/mobile-account`) and `modules/native-core` (`@ismou-workspace/mobile-native-core`). This page explains how it works, the parts that live outside this repository, and what a new app has to do.

The server side (the core's authorization server, native clients, native sessions) is described in the SDK's [`architecture/authentication.md`](https://github.com/ismou-workspace/sdk/blob/main/docs/architecture/authentication.md) › Native clients.

## How it works

### One Android account, many apps

- The device holds an Android account of type `net.ismou.account` (`IsmouAccounts.ACCOUNT_TYPE`). Only one at a time: signing in with another account replaces it.
- Every app ships the same authenticator (`IsmouAuthenticatorService`, declared in `modules/account`'s `AndroidManifest.xml`). Android uses the authenticator of **the app installed first**; the other apps reach the account through it.
- That works only because **every app is signed with the same key**. With different keys, Android doesn't let the apps share the account. Today every release build is signed with the Expo template's debug key, so they all match.
- Because any app may be the one whose authenticator Android uses, a change to `modules/account` means rebuilding and reinstalling **every** app.

### Signing in (OAuth with the core)

- All the apps are **one** OAuth client of the core, `ismou-mobile`: a public native client (RFC 8252), with no secret, PKCE S256 and pushed authorization requests (PAR). See `OAuthClient.kt`.
- `signIn(server?)` calls `AccountManager.addAccount`. The authenticator opens `SignInActivity`, which asks for the address of the Ismou if no address was given, pushes the authorization request, and opens the core's sign-in page in a Custom Tab.
- The request asks for `openid offline_access`, plus every permission of every app (`TokenScope.ALL`), with `prompt=consent`: the core grants offline access only on a consent screen. The consent screen opens only when there's a permission the person never allowed.
- The browser comes back to `<applicationId>:/oauth` (`RedirectActivity`, whose intent filter uses the `${applicationId}` placeholder) **of the app whose authenticator is in use**. That app hands the answer to its `SignInActivity`, which runs in a task of its own (`singleTask`, its own `taskAffinity`). So the answer arrives whichever app started the sign-in, and that app comes back to the front afterwards.
- The code is exchanged for tokens. The **refresh token becomes the Android account's password**, kept by Android. The user data holds `server`, `accountId` (`sub`) and `displayName`, all taken from the ID token.

### Tokens per app

- An app never holds the refresh token. It asks Android for an access token of **its own scope**: `getAccessToken('<scope>')`, which calls `AccountManager.blockingGetAuthToken` with `authTokenType` set to the scope's name.
- `TokenScope.kt` lists the scopes. Each one names the permissions the app needs, a subset of what was asked at sign-in. The authenticator mints the token by refreshing with the scope narrowed to those permissions (`Tokens.accessToken`).
- Refresh tokens **rotate** on each use, and a replayed one revokes the whole grant. That's why minting is `@Synchronized` (one refresh at a time) and the new refresh token is saved immediately.
- The authenticator declares `customTokens="true"` and returns an expiry, so Android caches each app's token until shortly before it expires. When the core refuses a token (401), the app calls `invalidateAccessToken(token)` and asks again, once (`CoreApi` does this for Kotlin callers).
- When the grant is gone (revoked, unused for a year, replayed), `getAuthToken` answers with a sign-in intent. Android then asks the person to sign in again, and JavaScript gets `SIGN_IN_REQUIRED`.

### Sessions at a platform app (native sessions)

Some apps of the platform, such as Artemis, have an API of their own, which never accepts the core's tokens. The device gets a **session** at such an app, as a browser does: the app's server holds tokens of its own for the account, so it calls the core for it (entities, the relay) and goes on working after the device left. For those, a scope has an `audience` (the app's id):

1. The authenticator refreshes a core token (for `account:read` only).
2. It finds the app's URL in the core's launcher (`GET /api/launcher`, the entry whose `kind` is `app` and whose `id` matches) and keeps it in the account's user data (`appUrl:<id>`, read back with `getAppUrl(id)`).
3. It exchanges the core token for a **session code** (RFC 8693 token exchange, `audience=<id>`): opaque, for that app only, used once within a minute.
4. It posts the code to the app (`POST <app>/api/platform/native-sessions`). The app's server redeems it at the core for its own tokens and answers a session token and its expiry.
5. It keeps the session in the account's user data (`appSession:<id>`) until it expires: every Ismou app of the device, and every restart, reuses it. `getAccessToken('<scope>')` returns its token, sent as `Authorization: Bearer`.

When the app refuses the session (`401`: it ended, for instance after a sign-out elsewhere), call `invalidateAccessToken(token)`: it forgets the session too, and the next `getAccessToken` opens another.

The core gives a session code only for an app the account allowed. The consent screen of the sign-in lists the apps of the client (its manifest's `apps`) with what they receive, and allowing allows them too. An app added to the client later gives `CONSENT_REQUIRED` until the person signs in again (`signIn()` shows only what is new). An Ismou without the app gives `NO_APP`.

### Signing out

`signOut()` revokes the refresh token at the core first (RFC 7009, best effort), then removes the Android account. Every app is signed out at once. Revoking the device's grant also ends the sessions opened from it: the core ends their grants and tells each app (back-channel logout). Signing out of the core in a browser does **not** sign the device out: the refresh token outlives the browser session.

## Outside this repository

The core must know the client. `ismou-mobile` is **built into every core**: `api/src/modules/native-clients/built-in-native-clients.json` in the core repository. It holds:

- `redirectUris`: one exact `<applicationId>:/oauth` per app. An app missing from this list can't sign in (the core rejects the redirect).
- `permissions`: everything any app may ask for. A permission missing here is silently dropped from the granted scope (`requested ∩ manifest ∩ account`).
- `apps`: the platform apps the client opens sessions at (`artemis` today), shown on its consent screen. Without one, the exchange fails with `invalid_target`.

A change to it means a new core release. It still lists Drive, Calendar, Contacts and Artemis, the apps this repository had before its fresh start.

## Adding an app

1. Create `apps/<name>` (Expo, Android only) with the `applicationId` `net.ismou.<name>`. Depend on `@ismou-workspace/mobile-account` and `@ismou-workspace/mobile-native-core` (`workspace:*`). Autolinking only reads the app's own `package.json`, so list both there.
2. Add `../../plugins/with-short-native-builds.js` to its Expo plugins (Windows path limits) and `minSdkVersion` 26 through `expo-build-properties`.
3. Add its scope to `TokenScope.kt` (`authTokenType` = the name used from JavaScript, plus its permissions), and to `TokenScope` in `modules/account/src/index.ts`. If it calls a platform app's API, give the scope an `audience` and add the id to `AppScope`.
4. In the core's `built-in-native-clients.json`, add `net.ismou.<name>:/oauth` to `redirectUris`, any new permission to `permissions`, and the app id to `apps` if the app calls a platform app's API. Release the core.
5. Sign it with the **same key** as every other Ismou app, and rebuild all of them if `modules/account` changed (`scripts/build-apks.sh`).

From JavaScript:

```ts
import {
  getAccessToken,
  invalidateAccessToken,
  signIn,
  signOut,
  useIsmouAccount,
} from '@ismou-workspace/mobile-account';

const account = useIsmouAccount(); // undefined while loading, null when signed out
await signIn(); // Android asks for the address of the Ismou
const token = await getAccessToken('artemis'); // Bearer for Artemis's API, at `await getAppUrl('artemis')`
// On a 401: await invalidateAccessToken(token), then getAccessToken again, once.
await signOut();
```

Errors carry a `code`: `CANCELLED`, `SIGN_IN_FAILED`, `SIGNED_OUT`, `SIGN_IN_REQUIRED`, `BAD_SCOPE`, and for an app's API `NO_APP` or `CONSENT_REQUIRED`.

## Pitfalls

- Apps signed with different keys each see no account, or a second authenticator for the same type. Always use one key.
- Testing a change to the account module on only one app: the authenticator in use may be another app's (the one installed first), which still runs the old code.
- `SignInActivity` must stay `exported`, `singleTask` and in its own task. Otherwise the browser's answer reaches the wrong task when another app started the sign-in.
- Never cache refresh tokens or access tokens yourself: Android's cache plus `invalidateAccessToken` is the single source of truth, and a stale refresh token used twice ends the grant.
- `modules/account` also carries `ContactsStructureService` (the contacts schema contacts apps read from the authenticator's app), and `native-core` carries the sync helpers (`IsmouSyncAdapter`, `SyncStatus`, `SyncNotifier`, the `IsmouSync` module), which the apps that sync a provider use (Contacts: `modules/contacts-sync`, its sync adapter for `com.android.contacts`). Sign-in doesn't need them. `CoreApi` (the core's entity API, with the account's token and the 401 retry) is generic and worth reusing.
