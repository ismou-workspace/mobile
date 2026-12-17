# Ismou Pass on Android

The Android app of [Pass](../../pass/docs/pass.md): the vault on the phone, and the two system entry points that fill it in every app. It shares the device's Ismou account like the other apps (`cross-app-sign-in.md`); its data is Pass's own, end-to-end encrypted, and its server is `../pass/api`.

## What it does

- **Autofill** (`AutofillService`, Android 8+): logins, one-time codes, cards and identities into any app, and into browsers through their web domains: Chrome, Firefox, Edge, Brave, Samsung Internet, Opera and DuckDuckGo, each by its release certificate (`BrowserAllowList`). Saves new logins and changed passwords.
- **Inline suggestions** (Android 11+): on a keyboard that shows them (Gboard, SwiftKey, Samsung Keyboard where it offers them), the matching items are chips in the keyboard's suggestion strip, the picker's "Open Ismou Pass" chip last. Any other keyboard gets the popup, as before.
- **Credential Manager provider** (`CredentialProviderService`, Android 14+): passwords and passkeys (WebAuthn, ES256) for any app and browser that uses Credential Manager.
- **Choosing another item**: "Open Ismou Pass" in the system's lists opens the app's picker. The person picks any item; then **just this time** or **always**. _Always_ writes the calling app into the item's targets, so it's offered next time.
- **The app itself**: unlock (master password, the recovery key, and fingerprint or face once turned on: see below), items (logins, cards, identities, notes), the generator, password health, settings.

## Biometric unlock

Off by default, turned on in the settings with one biometric check. The vault key is then kept on the phone sealed by a Keystore key (`pass-vault-core`'s `BiometricUnlock`, `AndroidBiometricKeys`): AES-256-GCM, never exported, usable only after a **strong** biometric check on every use (`BIOMETRIC_STRONG`, per use: `setUserAuthenticationParameters(0, …)` on Android 11+, `setUserAuthenticationValidityDurationSeconds(-1)` before). The master password is never kept.

- Only strong biometrics count: a device PIN or pattern never releases the key, and the prompt's negative button answers with the master password. Whether a face counts is the phone's decision (many phones class face unlock as weak); the switch is shown only when the phone reports a usable strong biometric.
- A new fingerprint or face enrolled on the phone invalidates the key (`setInvalidatedByBiometricEnrollment`): biometric unlock turns off, the master password is asked.
- Lock keeps it. Sign-out deletes it. A password change or a new recovery key keeps the same vault key, so it stays valid.
- Autofill never prompts from the service: a locked vault opens the unlock screen, which prompts once.

The PIN is in `pass-vault-core` (the server counts the wrong tries) but not wired to the app yet.

## The suggestion index (locked)

Opt-in, and on only with biometric unlock: the list and the keyboard's suggestions show items while the phone is locked. The index (`pass-vault-core`'s `SuggestionIndex`, file `pass/suggestions.bin`) keeps, per item, only its id, kind, title, a login's username and its addresses. It is sealed by an Android Keystore key that needs **no** user authentication, so it reads without a prompt, and it never holds a password, a TOTP secret, a card number, a note, a passkey, a custom field or history. Trashed items are not kept.

The trade-off, stated plainly: while the phone is locked, Pass's own process can read those titles, usernames and sites. They are what the keyboard strip shows anyway. Turning biometric unlock off, or the suggestions off, deletes the index; so do sign-out, a changed fingerprint or face, and the uninstall.

A locked suggestion opens with a biometric check over the calling app (`ItemAuthActivity`, translucent, not exported): the vault unlocks for the auto-lock window, and the field is filled without leaving the app. A cancelled or refused check forwards to the Pass app, where the master password works. Without the index, the keyboard shows one chip, "Unlock Ismou Pass", so the strip is never empty.

## Screens

The items list is a virtualized `FlatList` over an index built once per set of items (search text and order); a keystroke only filters, deferred so typing never waits. A new item is a floating button (hidden while the keyboard is open). Every screen with a field sits in a keyboard-aware container (`react-native-keyboard-controller`, `@ismou-workspace/mobile-ui/keyboard`). Once per phone, when a strong biometric is available and not enabled, a sheet offers to enable it; the settings keep the row. Settings are shared in memory, so its sections show at once.

## Site icons

A login's icon is its site's, fetched by Pass' server (`GET /api/site-icons/:host`, public icons only) and cached on the phone (`SiteIconStore`, files under `pass/icons/`): 256 KB at most, 7 days found, 6 hours none, 2 minutes unreachable, four at a time, in the background: the list shows letters at once and the icons as they arrive (the app asks again with a growing delay while some are still on their way). It follows the vault's `siteIcons` setting, the same privacy trade-off as the web (`../../pass/docs/pass.md`): the server learns the names of the sites. The app sends only plausible public host names (two or more labels, no IP); the server decides the rest and answers 404 for a site it won't serve. Where the web uses `tldts` for the public suffix, the app does not (no dependency for it).

## Settings

Unlock (biometric: always shown, with the reason it is off when it cannot be used; the suggestions without unlocking; the auto-lock; lock now), autofill (whether Pass is the autofill service and the credential provider, the sign-up email, the sites' icons, the sites never offered a save), security (the master password, changed without changing the vault key; a new recovery key), the account, the version. Import, export, account deletion and the device PIN stay on the web.

The first steps (autofill service, fingerprint or face unlock) show on the items list until done or hidden; hidden is kept in the vault's settings, so every device agrees.

## Architecture

Autofill and Credential Manager run without the app's screens, so the vault can't live in JavaScript. Two layers:

1. **`modules/pass-vault-core`** (Kotlin, `net.ismou.pass.vault`): the vault itself, a plain Android library with no Expo. Crypto (Argon2id, HKDF-SHA-256, AES-256-GCM with associated data, ECDSA P-256 for passkeys), the blob format and item codec (`v1.<iv>.<ciphertext>`, the same bytes as the web), the encrypted local cache, the Pass API client (Bearer from the device account's Pass session), matching (sites and Android apps), and the passkey provider logic. The vault key lives in memory while unlocked, with the auto-lock the web and extension have. No Android UI.
2. **`modules/pass-autofill`** (Kotlin, Android services): `PassAutofillService`, `PassCredentialProviderService`, the flows' bridge (`PassFlows`, `PassFlowHost`) for the picker and the unlock screen. It calls `pass-vault-core`. Declared in its manifest like `modules/contacts-sync`.
3. **`modules/pass-vault`** (Expo module): the JavaScript API (`src/index.ts`) and its Kotlin glue (`PassVaultModule`). It hands the Expo lifecycle's intents to `PassFlowHost`, and reads the Pass session through the device account. It depends on `pass-vault-core` and `pass-autofill`.
4. **`apps/pass`** (Expo): the screens (unlock, items, item, form, generator, settings, picker). It reads and writes through `modules/pass-vault`. Built only from `@ismou-workspace/mobile-ui`.

Minimum Android version: 8.0 (API 26), for the autofill service; inline suggestions need Android 11 (API 30), biometric unlock Android 8 or later, with a strong biometric (`androidx.biometric`); passkeys need Android 14 (API 34).

The inline suggestions (`InlinePresentations`, `InlineSelection`): the keyboard's `InlineSuggestionsRequest` gives the number of suggestions and their specs; the strip gets the first items, then the picker's entry, and the popup keeps every dataset as before. Each strip chip is a title and the Pass mark, no username, no password.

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

No device or emulator is available in this environment, so the Android services, the autofill matrix (Chrome, Firefox, DuckDuckGo, native apps), the inline strip on each keyboard (Gboard, Samsung Keyboard, SwiftKey), biometric unlock (the Keystore key, the prompt, invalidation on enrolment) and Credential Manager are verified by unit tests and by reading the platform's contracts, not by running them. The unit tests cover the browser allow-list, the strip's selection, and the biometric sealing format; the Keystore and the prompt are only checked on a device. The Play Console declarations for the Autofill and Credential Provider policies are a manual step.

## Same rules as the web client

A vault is opened on both, so the limits are the web's: a generated password up to 128 characters, a master password of 10 characters at least and hard enough to guess (zxcvbn, English and French dictionaries, score 3 or more: `domain/strength.ts`, loaded on first use), and one-time codes in SHA-1, SHA-256 and SHA-512 (`domain/sha.ts`, checked against the platform's digests and RFC 6238's vectors).
