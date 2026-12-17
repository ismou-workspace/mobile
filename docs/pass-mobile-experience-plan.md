# Plan: Ismou Pass on Android, made easy

Status: **proposed**, waiting for approval. Nothing is built yet.

What the person reported: they cannot find where biometric unlock is set up; no suggestion appears in the keyboard's strip; the item list has no site icons; the settings are thin; and the Ismou app, asked for a permission, makes them click twice and keeps showing a card that never goes away. What they want: the vault's list kept on the phone **without any secret**, so a suggestion is always there, and a tap only asks for the biometric, **over the app they are in**.

## What I found (the causes, not the symptoms)

1. **Biometric unlock is hidden, not missing.** `settings.tsx` draws the row only when `biometricStatus().available` is true (a _strong_ biometric is enrolled). On a phone whose face unlock is classed weak, or with no fingerprint enrolled, the row is silently absent, with no word on why. Nothing else in the app offers it either: not after setting up, not on the lock screen.
2. **No chip in the keyboard strip, because the vault is almost always locked.** The vault key lives in memory only. After the process dies, or the auto-lock fires, `AutofillResponses.responseFor` takes the `FillPlan.Locked` branch: a `setAuthentication` with a dropdown presentation and **no inline presentation**, so the keyboard has nothing to show. Inline chips exist only for an unlocked vault, i.e. rarely. Even then, tapping "unlock" opens the whole React Native app (cold start, away from the current app).
3. **The list is only readable after unlock**, so no screen, no chip and no icon can exist before it. Item titles live inside encrypted blobs.
4. **Favicons are not drawn on mobile.** The platform has them done: the Pass server's `GET /api/site-icons/:host` (public icons only, `Cache-Control: private, max-age=604800`), the vault setting `siteIcons` (on by default, same privacy trade-off as the web, `pass/docs/pass.md`). `LetterMark` in `mobile-ui` has no image support, and the app has no `siteIconHostOf`.
5. **Settings** has: auto-lock, lock now, biometric (hidden), new recovery key, account, version. The web has, and mobile lacks: site icons, sign-up email, never-save sites, change master password. Mobile also has nothing on autofill (is Pass the active service? the shortcut to the system setting).
6. **Consent takes two taps and leaves a stale card.** Sequence today: `CONSENT_REQUIRED` → `IsmouGate` card ("Continue with Ismou", tap 1) → Ismou app opens → `AccountScreen` banner ("… wants to use Pass", **Continue**, tap 2) → `updateCredentials` → Custom Tab → back in Ismou → JS `returnToApp`. The banner is driven by the launch extras `net.ismou.RETURN_TO` / `net.ismou.SCOPE`, which nothing resets after success, and the screen never compares the asked scope with `granted` (which JavaScript cannot even read). If the return fails (swallowed `.catch`) or the Ismou task is reopened from Recents, the old card is back.

## Decisions

1. **A local, secret-free suggestion index** (below) is the foundation: it feeds the locked chips, the icons, and the locked list. It is opt-in, tied to biometric unlock, and device-local (never synced, never on the server).
2. **A fill is authenticated per dataset, by a small translucent activity**, not by the app: biometric prompt over the calling app, no React Native boot. The Pass app is only the fallback (master password).
3. **Icons are fetched and cached natively**, once, by the Kotlin vault module, so the list, the locked chips and the offline case share one cache.
4. **Consent is native and direct**: the calling app starts a transparent Ismou activity that goes straight to the Custom Tab and straight back. No intermediate screen, no card.
5. Weak biometrics stay refused: an Android Keystore key bound to the biometric (`BIOMETRIC_STRONG`, per use) needs a class 3 sensor. We say so in the settings instead of hiding the row.

## 1. The suggestion index (`pass-vault-core`)

**What it holds**, per item, and nothing else: `id`, `kind`, `title`, for a login its `username` and its `urls` (sites and `androidapp://` targets), for a card/identity its title only. **Never**: passwords, TOTP secrets, card numbers, notes, passkeys, custom fields, history.

**Where**: `SuggestionIndex` next to `EncryptedCache` (`cache/`), file `pass/suggestions.bin` in the app's private directory, sealed with a dedicated Android Keystore AES-256-GCM key that needs **no** authentication (`AndroidIndexKey`, like `AndroidBiometricKeys` without the biometric binding). The Keystore key never leaves the device; the file is useless elsewhere.

**Trade-off, stated plainly** (goes into `docs/pass.md` here and `pass/docs/pass.md`): a locked phone's Pass process can read titles, usernames and sites without the master password or a biometric check. This is the price of showing suggestions before unlocking; it is the same data a person sees in the keyboard strip. It is **off unless biometric unlock is on** (a switch "Suggestions without unlocking", default on when biometric is enabled, device-local preference), deleted when it is turned off, at sign-out, on `KeyPermanentlyInvalidated`, and on `uninstall()`.

**Written** while unlocked, in `PassVault`: after `syncCache()`, `createItem`, `updateItem`, `setTrashed`, `deleteItem` (trashed items are left out). **Read** by `AutofillResponses` and `CredentialResponses` when locked.

**Matching**: `Matching.kt` and `FillPlanner` take `DecryptedItem`. Extract the fields they really read (`SiteTargets`: urls, kind, title, username) into one small interface implemented by both `DecryptedItem` and `IndexedItem`, so a locked plan and an unlocked plan are the same code, tested once.

## 2. Suggestions in the keyboard, locked or not

Today: `Locked` → one authentication, no inline. New:

- `FillPlanner.plan` with `locked = true` and an index returns **`FillPlan.LockedItems`**: the same datasets as unlocked (items first, then "Open Ismou Pass"), but each carries the item id and **no values**.
- `AutofillResponses.datasetOf` gives each such dataset `setAuthentication(sender → ItemAuthActivity, EXTRA_ITEM_ID)` plus its inline presentation (title, Pass mark, and the site's icon when cached: `Icon.createWithBitmap`). `InlineSelection` is unchanged.
- Locked with no index (or index off): one authentication entry **with an inline presentation** ("Unlock Ismou Pass", `FillResponse.setAuthentication(ids, sender, presentation, inlinePresentation)`, API 30). This alone already puts a chip in the strip for everyone.
- Unlocked: unchanged (plain datasets).
- `ItemAuthActivity` (new, in `pass-autofill`, `FragmentActivity`, `Theme.Translucent.NoTitleBar`, `excludeFromRecents`, `noHistory`, not exported): reads the item id, opens `BiometricPrompt` with `BiometricUnlock.unlockCipher()` (the prompt's text names the item), `PassVault.unlockWith(key)`, decrypts the cached record, answers `datasetOfItem` as `EXTRA_AUTHENTICATION_RESULT`, finishes. It is part of the calling app's task, so nothing visually leaves it. The vault stays unlocked for the auto-lock window, so the next fills are instant and silent.
- Biometric cancelled, locked out, off or invalidated: the activity forwards to the Pass app with the existing `EXTRA_ITEM_ID` flow (master password), as today.
- Same for **Credential Manager** (Android 14): locked entries come from the index and carry a `PendingIntent` to the same activity; `CredentialResponses` gets the same split.
- `autofill_service.xml` already has `supportsInlineSuggestions`. Settings gets an "Autofill" section that says whether Pass is the active service and opens the system page (below), because a chip never appears when another service is selected: this was never checked anywhere in the app.

## 3. Site icons

- `pass-vault-core`: `SiteIconStore`: `get(host)` returns a cached file or null; `prefetch(hosts)` fetches missing ones through `PassApi` (Bearer from the device account), four at a time, 256 KB cap, 7 days found / 6 hours none / 2 minutes unreachable (same as the server), files in `pass/icons/`, only when the vault's `siteIcons` is true. Cleared when the setting turns off and at sign-out. It never runs while the vault is locked: the hosts come from the index, but the setting itself is read from the decrypted settings, so the answer is remembered device-locally the moment it is read.
- `pass-vault` (Expo module): `siteIcons(hosts): Record<host, file://…>`.
- App: `siteIconHostOf` / `isSiteIconHost` ported from `pass/contracts/src/vault/matching.ts` (public hostnames only, no IPs, no ports; `tldts` joins the catalog), with the same vectors in a test.
- `mobile-ui`: `LetterMark` gains `source` (the icon on a white tile, the letter underneath while it loads or when it fails), mirroring the SDK's `LetterMark`.
- Used by the list rows, the item screen, the picker, the locked chips.

## 4. The app: a list that is there at once

- The index also serves the app: opened locked, the **list shows immediately** (titles, usernames, icons, search, filters), without the full-screen lock. Tapping an item, "new", or copying anything asks for the unlock (biometric sheet first, master password as the fallback), then continues where the person was. With the index off, the lock screen stays as today.
- `VaultGate` keeps its overlay for `missing` and for "locked with no index"; a new `useUnlockThen(action)` runs an action after an unlock.
- A one-time **onboarding card** on the list, in order, each dismissible and remembered locally: _Turn on autofill_ (system page), _Unlock with fingerprint_ (the biometric switch, one tap), then it disappears when done.

## 5. Settings

Sections, in this order (all texts in `en.ts` and `fr.ts`):

- **Unlock**: _Biometric unlock_ always visible. Switch when usable; otherwise a row that says why, from `BiometricManager.canAuthenticate`: no sensor, nothing enrolled (button: `Settings.ACTION_BIOMETRIC_ENROLL`), only a weak biometric (explained). `biometricStatus()` becomes `{ available, enabled, reason }`. _Suggestions without unlocking_ (needs biometric on). _Auto-lock_. _Lock now_.
- **Autofill**: status of Pass as the autofill service and as the credential provider, with the system shortcuts (`ACTION_REQUEST_SET_AUTOFILL_SERVICE`, `ACTION_CREDENTIAL_PROVIDER` on 14); _Sign-up email_; _Show sites' icons_ (`siteIcons`, with the server-learns-hosts note); _Never offer to save_ (the `neverSave` list, removable).
- **Security**: _Change master password_ (the module already has `setPassword`), _New recovery key_.
- **Account**, **About** as today.
- Not now (stay on the web, say so in the About section): import/export, delete everything, PIN (the Kotlin side exists, the server counts tries; not wired, not asked).
- `domain/settings.ts` reads and patches `siteIcons`, `signUpEmail`, `neverSave`, keeping every unknown key as it does.

## 6. Ismou account: a consent with no friction

Target sequence: Pass needs a permission → **Custom Tab opens** → the person allows → **Pass is in front again**, signed in. No Ismou screen, no card.

- **New `ConsentActivity`** in `modules/authenticator` (Ismou app only), exported, transparent, `excludeFromRecents`, own task affinity, action `net.ismou.CONSENT` with `net.ismou.SCOPE` and `net.ismou.RETURN_TO`. Native, so no React Native boot.
  - No account: it forwards to the Ismou main activity (the first sign-in, as today).
  - A pure decision (`ConsentPlan`, in `native-core`, tested on the JVM next to `Permissions`): `AlreadyGranted` (`Permissions.missing(scope, granted)` empty: return at once, no browser), `SignIn`, `Authorize(scope)`; and `returnTarget` validation (allow-list `IsmouApps.APP_PACKAGES` only, scope must be a known `TokenScope`).
  - `Authorize` calls `AccountManager.updateCredentials(account, scope)`, which opens `SignInActivity` and its Custom Tab, unchanged. Done, error or cancel: the activity starts the return app's launch intent natively (`NEW_TASK | CLEAR_TOP`) and `finishAndRemoveTask()`. A failure is also returned to the app (it simply asks again, with the gate's button as the only manual path).
- **`modules/account`**: `openIsmou(scope)` starts `ConsentActivity` directly when a scope is given, and the main activity only for the first sign-in.
- **The first sign-in asks the app's scope too**: `RETURN_TO` and `SCOPE` ride along, so a fresh phone does one browser trip, not two (`Permissions.authorizationScope(granted = [], scope)`).
- **`NativePlatformProvider`**: on `CONSENT_REQUIRED` it starts the consent itself, once per foreground, without showing a card. Only a cancelled or failed attempt shows `IsmouGate`, with "Try again". `useRetryOnReturn` already refreshes on return.
- **The stale card**: `describe()` exposes `granted`; `AccountScreen` shows the app banner only while `missing(scope, granted)` is non-empty, and clears `returnTo`/`scope` after a successful sign-in. A reopened Ismou app shows the account, never an old request.
- **Security**: same posture as today: the extras are validated (known scope, allow-listed return package) and the request only opens the core's own consent page, which the person must approve. We do not rely on the caller's identity, so `SignInActivity` stays unexported.

## Changes by repository

| Repository                                                                                    | Change                                                                                                                                      |
| --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `mobile` `modules/pass-vault-core`                                                            | `SuggestionIndex`, `AndroidIndexKey`, `IndexedItem`/`SiteTargets`, `SiteIconStore`, wiring in `PassVault`; tests                            |
| `mobile` `modules/pass-autofill`                                                              | `ItemAuthActivity`, `FillPlan.LockedItems`, inline for the locked entry, credential entries from the index, icons in chips; manifest; tests |
| `mobile` `modules/pass-vault`                                                                 | `siteIcons`, `autofillStatus`, `biometricStatus.reason`, index switch, `changePassword`                                                     |
| `mobile` `apps/pass`                                                                          | settings sections, locked list, onboarding card, icons, `useUnlockThen`; `domain/` additions with vitest                                    |
| `mobile` `packages/ui`                                                                        | `LetterMark.source`                                                                                                                         |
| `mobile` `modules/authenticator`, `native-core`, `account`, `apps/ismou`, `packages/platform` | `ConsentActivity`, `ConsentPlan`, native return, `granted` exposed, banner rule, provider auto-start, tests                                 |
| `mobile` `docs`                                                                               | `pass.md` (index, flows), `cross-app-sign-in.md` (the new consent sequence)                                                                 |
| `pass` `docs/pass.md`                                                                         | the locked index as a departure, with its trade-off                                                                                         |
| `sdk`, `core`                                                                                 | **none**: `siteIcons`, the site-icons route and the `pass` client manifest already exist                                                    |

No SDK or core release is needed, so nothing crosses the release chain; `mobile` has no workflow, it is built by `scripts/build-apks.sh`.

## Order of work

1. Biometric row always visible with reasons, onboarding card (small, immediately useful).
2. Consent: `ConsentPlan` + tests, `ConsentActivity`, native return, `granted`, banner rule, provider auto-start.
3. `SuggestionIndex` + `SiteTargets` refactor of matching (tests first: codec, seal/open, no secret field present, matching parity).
4. Locked datasets, `ItemAuthActivity`, locked inline entry, credential entries.
5. `SiteIconStore`, module call, `LetterMark.source`, list/picker/item/chips.
6. Locked list and `useUnlockThen`.
7. Settings sections.
8. Docs, versions (Pass 0.3.0 / versionCode 4, Ismou bumped), then the checks.

## Checks and delivery

- `pnpm format`, `pnpm lint`, `pnpm typecheck`, `pnpm test` per package that changed (the packages' own tests only), and `./gradlew :…:testDebugUnitTest` from `apps/pass/android` and `apps/ismou/android` for the Kotlin modules.
- `scripts/build-apks.sh ismou pass` (Artemis and Contacts are rebuilt too, since `platform` and `ui` changed: `scripts/build-apks.sh`), then the APKs are copied to `C:\Users\ilucasdelayssac\Documents\MEGA\tmp\ismou-workspace-apks`. All are signed with the same key, as Android requires to share the account.
- Commits: author `Ismael Lucas de Leyssac <geodgit@duck.com>`, no Claude trailer, only my files staged (`scripts/status.sh` before and after); pushed to `main` of `mobile` and `pass` (docs).
- I do not drive a device or a browser (your rule): the on-phone walk-through is yours: unlock with fingerprint from a locked state; a chip in Gboard on a login page and in an app; tap it → prompt over the app → filled; a fresh install asking Pass's permission → one browser trip → back in Pass.

## Risks and open points

- **Keyboards**: inline chips depend on the keyboard (Gboard, SwiftKey, Samsung Keyboard). Others get the dropdown, which now also works locked.
- **Weak face unlock** stays unusable for the key (Android's rule); the setting explains it.
- **A phone with the index on** keeps titles and usernames readable by the app's own process while locked. Documented, opt-in, and off in one tap.
- **`BiometricPrompt` in a translucent activity started by an autofill authentication** is the supported pattern, but its look differs by Android version: first thing to confirm on the device.
