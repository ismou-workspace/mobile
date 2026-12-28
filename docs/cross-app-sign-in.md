# Signing in across the Ismou Android apps

One sign-in for the phone: the person signs in once, in the **Ismou app** (`net.ismou.workspace`), and every other Ismou app (Artemis, Contacts, Pass, …) is signed in. The other apps never sign anyone in themselves: they ask the Ismou app.

## The pieces

- **Ismou app** (`apps/ismou`): the only app that signs in and out. It holds the Android authenticator (`modules/authenticator`), the one OAuth client the core knows (`ismou-mobile`, redirect `net.ismou.workspace:/oauth`) and a screen: the address of the Ismou to sign in to, then the account and a sign-out.
- **The device account** (Android `AccountManager`, type `net.ismou.account`): its password is the OAuth refresh token, and its user data holds the server, the account's id, its display name, the permissions granted so far (`granted`) and the app sessions (`appSession:<app>`). Apps signed with the same key can read it.
- **`Tokens`** (`modules/authenticator/android/src/main/java/net/ismou/authenticator/IsmouAuthenticator.kt`, an `internal object`): the only code that mints tokens from the refresh token, one at a time under a lock. Its pure scope arithmetic is `Permissions` and `StoredSession` (`modules/native-core`, `net.ismou.core`), tested on the JVM.
- **`@ismou-workspace/mobile-account`** (`modules/account`), in every other app: `useIsmouAccount`, `getAccessToken(scope)`, `getAppUrl(app)`, `openIsmou(scope?)`. No sign-in, no sign-out.
- **`@ismou-workspace/mobile-platform`**: `NativePlatformProvider` (apps with their own API: Artemis, Pass) and `NativeAccountProvider` (apps that use the core's API: Contacts) gate the app on the account; `IsmouGate` is the shared screen they show.

## The first sign-in

1. An app finds no account: its home screen shows **Sign in with Ismou** (blue, the core's mark). If the Ismou app isn't installed, it says to install it.
2. The button opens the Ismou app, passing the calling package (`net.ismou.RETURN_TO`).
3. The person gives the address of their Ismou and signs in (browser, PKCE, PAR). The request asks for **`openid offline_access` only**: a refresh token and no permission. The account is created with no granted permission.
4. The Ismou app brings the calling app back (`returnToApp`, allow-listed packages only: `IsmouApps.APP_PACKAGES`).
5. Back in front, the app looks again (`AppState` active) and opens. Its first token call is refused for lack of permission, which is the consent path below.

## Scopes and consent

Each app's permissions come on its first use, never at sign-in. Two things decide a missing permission, both reported as `CONSENT_REQUIRED` to the app:

- **The core's API** (`CONTACTS`, `ACCOUNT`): the refresh token is narrowed to the scope's permissions. The core refuses a refresh token that lacks one (`invalid_scope`): the authenticator maps that to `CONSENT_REQUIRED`.
- **An app's own API** (`ARTEMIS`, `PASS`): the same refresh is done first, so a missing permission stops there. The session code is refused (`consent_required`) when the account allowed the app nothing. The app's session is then redeemed by the app's server, which the core answers with the intersection of the app's manifest, the account's consents and its permissions: **silently**, with no error for a partial grant. So the authenticator checks the `scope` of that answer when the app's server passes it on (`AppSession.scope`), and raises `ConsentRequiredException` for any permission the scope needs but the session lacks. A session without `scope` is accepted: the core's refresh already checked the grant. The SDK's `NativeSession` (`sdk/packages/contracts/src/native-clients.ts`) does not carry `scope` yet; until it does, a partial app consent is not detected here.

The step-up for a missing permission, which the app starts with `openIsmou(scope)`, with no card and no second tap:

1. The app's provider (`NativePlatformProvider` / `NativeAccountProvider`, through `useConsentStart`) starts the consent itself, once per foreground. `openIsmou(scope)` starts the exported, transparent `ConsentActivity` of the Ismou app (`net.ismou.CONSENT`, with `net.ismou.SCOPE` and `net.ismou.RETURN_TO`). The card (`IsmouGate`) only shows after a cancelled or failed attempt.
2. `ConsentActivity` decides with `ConsentPlan` (`native-core`, tested): already granted returns to the app at once; no account is the first sign-in, in the Ismou app's own screen; otherwise `AccountManager.updateCredentials` for the device account, with the scope.
3. `SignInActivity` starts a new authorization for **`Permissions.authorizationScope(granted, requested)`**: `openid offline_access`, then the permissions granted so far (`granted`, the user data), then the ones the scope asks for. It is PAR + PKCE S256, `prompt=consent`, the same client. The core shows the whole list and badges only the new permissions; it skips the screen when nothing is new.
4. The answer must be the same person: its `sub` must be the account's `accountId`, or the sign-in is refused. The new refresh token replaces the old one; `granted` becomes what was asked (the granted set plus the scope's permissions). Then `ConsentActivity` brings the app back natively (`NEW_TASK | CLEAR_TOP`, the allow-listed `RETURN_TO` only) and finishes out of Recents, which calls its token again. A cancel or a failure also brings the app back; it then asks again.

A re-sign-in without a scope (`signInAgain()`, the account's "sign in again" banner after `SIGN_IN_REQUIRED` when no app asked for anything) asks for the granted permissions only, so it keeps what was allowed.

### Grant id of a second authorization

A second authorization does **not** need a grant id from the phone, and the phone sends none. In the core (`core/api`), `interaction.service.ts` `grant()` reuses `interaction.grantId` when it names a grant of the same account and client. oidc-provider sets that from `loadExistingGrant`, which the core does not override: it reads `session.grantIdFor(clientId)`, the grant of the browser's OIDC session (the cookie of the Custom Tab, shared with the browser). So the step-up reuses the first sign-in's grant while that session lasts. If the session is gone, the core creates a new grant with the union; the phone then holds that grant's refresh token and the old grant stays until it expires. The permissions stay right either way (the union is requested), only the grant count differs. The authenticator keeps no grant id and needs none.

## Tokens

`TokenScope` (`modules/native-core`, `TokenScope.kt`) has what each app asks for: `ARTEMIS` (the core's assistant: its API is the core's, `account:read` and `artemis:use`), `PASS` (an app's own API: `audience` = the app id, `account:read`), `ACCOUNT` (`account:read`) and `CONTACTS` (`contacts.contact:read`, `contacts.contact:write`) on the core. A token is minted from the refresh token, which rotates: a replayed one revokes the grant.

## The core

The core knows one mobile client, `ismou-mobile`, in `api/src/modules/native-clients/built-in-native-clients.json` (core repository). Its `permissions` are the most it may ask an account for; its `apps` are the apps whose own API it may open sessions at (`issueCode` checks them). A new app or permission goes there first. Changing the manifest re-enrolls the client: every grant is revoked once, and every phone signs in again.

## Adding an app

1. Add its package to `IsmouApps.APP_PACKAGES` and to the Ismou app's `ismou.apps` texts (`apps/ismou/src/translations/en.ts` and `fr.ts`).
2. Add a `TokenScope` with its permissions. If it calls its own API, set its `audience` and add its id to the core's manifest `apps`. Add the permissions to the manifest's `permissions` first if they are new (the client's ceiling).
3. Mirror the scope in `modules/account` (`TokenScope`, `AppScope`) and call `getAccessToken(scope)`, `getAppUrl(app)` or `openIsmou(scope)` from the app.
4. Wrap it in `NativePlatformProvider` or `NativeAccountProvider` with `renderGate` returning `IsmouGate` with its brand. The gate's `CONSENT_REQUIRED` and `SIGN_IN_REQUIRED` open the Ismou app for the scope the provider names.
5. Sign it with the same key as the others, and give it its own `scheme` (never `net.ismou.workspace`'s).
