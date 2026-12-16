# Ismou Pass on Android

The Android app of [Pass](../../pass/docs/pass.md): the vault on the phone, and the two system entry points that fill it in every app. It shares the device's Ismou account like the other apps (`cross-app-sign-in.md`); its data is Pass's own, end-to-end encrypted, and its server is `../pass/api`.

## What it does

- **Autofill** (`AutofillService`, Android 8+): logins, one-time codes, cards and identities into any app, and into browsers (Chrome, Firefox) through their web domains. Saves new logins and changed passwords.
- **Credential Manager provider** (`CredentialProviderService`, Android 14+): passwords and passkeys (WebAuthn, ES256) for any app and browser that uses Credential Manager.
- **Choosing another item**: "Open Ismou Pass" in the system's lists opens the app's picker. The person picks any item; then **just this time** or **always**. _Always_ writes the calling app into the item's targets, so it's offered next time.
- **The app itself**: unlock (master password, the recovery key, a PIN per device), items (logins, cards, identities, notes), the generator, password health, settings.

## Architecture

Autofill and Credential Manager run without the app's screens, so the vault can't live in JavaScript. Two layers:

1. **`modules/pass-vault-core`** (Kotlin, `net.ismou.pass.vault`): the vault itself, a plain Android library with no Expo. Crypto (Argon2id, HKDF-SHA-256, AES-256-GCM with associated data, ECDSA P-256 for passkeys), the blob format and item codec (`v1.<iv>.<ciphertext>`, the same bytes as the web), the encrypted local cache, the Pass API client (Bearer from the device account's Pass session), matching (sites and Android apps), and the passkey provider logic. The vault key lives in memory while unlocked, with the auto-lock the web and extension have. No Android UI.
2. **`modules/pass-autofill`** (Kotlin, Android services): `PassAutofillService`, `PassCredentialProviderService`, the flows' bridge (`PassFlows`, `PassFlowHost`) for the picker and the unlock screen. It calls `pass-vault-core`. Declared in its manifest like `modules/contacts-sync`.
3. **`modules/pass-vault`** (Expo module): the JavaScript API (`src/index.ts`) and its Kotlin glue (`PassVaultModule`). It hands the Expo lifecycle's intents to `PassFlowHost`, and reads the Pass session through the device account. It depends on `pass-vault-core` and `pass-autofill`.
4. **`apps/pass`** (Expo): the screens (unlock, items, item, form, generator, settings, picker). It reads and writes through `modules/pass-vault`. Built only from `@ismou-workspace/mobile-ui`.

Minimum Android version: 8.0 (API 26), for the autofill service; passkeys need Android 14 (API 34).

The web's matching and crypto stay the reference: the Kotlin side is tested against vectors generated from `pass/contracts` (`contracts/test/vectors`, to add), so both clients read each other's blobs.

### Why not Argon2 / WebCrypto in JavaScript

`hash-wasm` (Argon2id) is WebAssembly, which Hermes doesn't run, and React Native has no `crypto.subtle`. On the JVM, Bouncy Castle provides Argon2id, HKDF, AES-GCM and ECDSA with the same byte output; no WASM, no polyfill.

## Pass changes (the `pass` repository)

- **Keep unknown keys**: item content is re-encoded whole on every write, and Zod strips keys it doesn't know, so an older client erases a newer client's fields on its next write. Item content schemas become `.loose()`, with a test.
- **Android app targets**: an entry `androidapp://<package>` in a login's `urls`. Pass already keeps it raw (it's what Bitwarden exports); matching gets `appOf` / `matchApp`; `siteOf` is unchanged (an app target is never a site); the title of a new login is app-aware. The web and the extension are unaffected (they ignore non-http URLs today; tests cover it).
- **Cross-client vectors**: master-key derivation, recovery-key wrap, PIN verifier, the AES-GCM blob with AAD. Generated from the contracts' code, checked by the Kotlin tests and by the contracts' tests.
- The passkey byte-level logic (clientData, authenticator data, COSE key, DER signature) stays in `extension/` for now; the Kotlin port follows it, with the same test vectors.

## Platform changes (the core, the mobile repo)

- **A new token scope** `PASS` (`TokenScope.kt`, `modules/account`'s `TokenScope` and `AppScope`), and `"net.ismou.pass"` in `IsmouApps.APP_PACKAGES` and the Ismou app's texts.
- **The core's built-in client `ismou-mobile`** gets `pass` in its `apps` and its `account:read`-style permissions for Pass. Changing its manifest **revokes every grant of that client** and signs every Android phone out once (Artemis and Contacts too). Accepted: it happens once, with the Pass release.

### Incremental consent (decided)

The Ismou app's sign-in requests only `openid offline_access` (the core's native-client scopes; there is no `profile` scope in the core, so it is not requested). Each app asks for its permissions when it first needs them:

1. An app gets its session from the core (native session, audience = the app). The core **does not** refuse a missing permission: it returns the intersection of the app's manifest, the person's consents and the account's permissions, silently. So **the app checks the permissions in what it gets back** and treats a missing one as "consent required" (the existing `CONSENT_REQUIRED` path).
2. The app opens the Ismou app on its consent screen with the scopes it needs. The Ismou app runs a new authorization request with **PAR and PKCE S256**, asking for the scopes already granted plus the new ones. The core shows the whole list and badges only the new permissions; it is skipped when nothing is new.
3. The core issues a rotated refresh token for the union; the Ismou app stores it; the calling app retries.

Facts from the core that shape this (verified, `core/api`):

- Scopes outside the client's manifest are dropped silently. `pass` must be in `ismou-mobile`'s manifest (with its apps) for any of this to work.
- A new authorization creates a new grant unless it reuses the interaction's grant id; the Ismou app must reuse it, or grants accumulate. Replaying a rotated refresh token ends the grant.
- Consent is per (account, app): one row per app, permissions unioned across authorizations.

This is OAuth 2.1 compatible: authorization code with PKCE for every client, exact redirect URIs, no implicit or password grant, rotated refresh tokens, least privilege by default.

**One login per app is not needed**: one account, one refresh token on the phone, one consent per app.

Not in the core, and not needed: an app-audience access token minted by the core. Native sessions give the app a code that its own server redeems, as now.

## Design system

`packages/ui` (`@ismou-workspace/mobile-ui`) gets what a password manager needs and the apps don't have yet, each with its unit tests where the logic is testable: a letter mark for items, a copy row, a secure field with reveal, a segmented control, PIN boxes, a progress ring (TOTP), a search bar, a form section, a bottom tab bar, a choice sheet ("just this time / always"), and a generator stepper.

## Order of work

1. Pass repo: `.loose()` on item content, app targets, cross-client vectors. (`pass`)
2. Design system components with tests. (`mobile/packages/ui`)
3. The Kotlin vault: crypto, codec, cache, API client, matcher, passkeys; tested against the vectors. (`mobile/modules/pass-vault`)
4. Autofill and Credential Manager services, the authentication activity, the "always" write. (`mobile/modules/pass-autofill`)
5. The Expo app: wiring, screens, the picker route, translations (en/fr), tests of the view-models. (`mobile/apps/pass`)
6. Token scope, account module, texts; the core's manifest (after the decision). (`mobile`, `core`)
7. Release: `app.json`, icon from the suite's mark, `build-apks.sh pass`, store texts. The release key is still the template's debug key: a real release key is needed before publishing.

## Not verifiable here

No device or emulator is available in this environment, so the Android services, the autofill matrix (Chrome, Firefox, native apps) and Credential Manager are verified by unit tests and by reading the platform's contracts, not by running them. The Play Console declarations for the Autofill and Credential Provider policies are a manual step.
