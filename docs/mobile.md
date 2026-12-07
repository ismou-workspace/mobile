# Ismou on Android

## One account for the four apps

The device has one Ismou account, an Android account of type `net.ismou.account`. Every Ismou app declares the same authenticator (`modules/account`); Android uses the one of the app installed first, and the others reach the account through it, since they are signed with the same key. Signing in from any app signs them all in; signing out signs them all out.

The apps are one OAuth client of the core, `ismou-mobile`: public, with PKCE and pushed authorization requests, coming back to each app's own address (`net.ismou.drive:/oauth`, ...). Every core enrolls it, built in (its manifest is the core's `api/src/modules/native-clients/built-in-native-clients.json`); each person consents to it on first sign-in.

- Signing in asks for every permission the apps use, and `offline_access`: the core gives a refresh token, which survives signing out of the browser. It is the account's password, kept by Android.
- Sign-in runs in its own task (`SignInActivity`, in the app whose authenticator Android uses): the browser's answer comes back to it whichever app asked.
- Each app asks the authenticator for tokens of its own scope (`drive`, `calendar`, `contacts`, `artemis`: `TokenScope.kt`). The authenticator mints them from the refresh token, narrowed to that scope, one refresh at a time: the refresh token rotates on each, and a replayed one revokes the grant.
- An app of the platform (Artemis) takes an app token instead: the authenticator finds the app's address in the core's launcher (kept in the account's user data, `getAppUrl`), then exchanges a core token for one whose audience is the app (RFC 8693, `audience=artemis`), valid ten minutes. The core refuses it until the person allowed the app once, in the browser (`APP_REFUSED`); an Ismou without the app gives `NO_APP`. The SDK's `architecture/authentication.md` describes the exchange.
- When the grant is gone (revoked by the person or an administrator, or unused for a year), Android asks the person to sign in again.
- Signing out revokes the grant, then removes the account, and with it whatever the apps synced.
- The account's avatar is the core's PNG of it (`/api/accounts/<id>/avatar.png`, `AccountAvatar`): photo or generated face alike.

## Syncing on its own

Signing in, from any app, turns the sync of calendars and contacts on (`SyncStatus.enableAll`), and Calendar and Contacts turn it on again whenever they open with their access allowed. Android then syncs every 15 minutes (its shortest period), on changes made on the device, and when a calendar or contacts app asks (pulling to refresh): the apps never need opening. Android may delay it on battery saving, and runs nothing while "Auto sync data" is off.

## Calendar

A sync adapter of `com.android.calendar` (`modules/calendar-sync`): any calendar app shows Ismou's calendars, and what it creates or changes in them goes to Ismou. It syncs on its own (above), and on demand (the app's "Sync now").

- Calendars come down from every provider of `calendar.calendar`: the calendar app's are shown, the others (a Google bridge, likely on the device already) are hidden until the person shows them. A calendar is read-only on the device without `write` on it.
- Events from 90 days ago to 400 days ahead come down (`calendar.event` lists, 99 days at a time), series whole: Ismou's rules become `RRULE`s, its removed occurrences `EXDATE`s, all-day events midnights in UTC as Android wants them.
- Changes go up before anything comes down: creations, changes (a new calendar is a creation there and a deletion here), deletions, and removed occurrences (`delete-occurrence`), whether the calendar app removes one with an exception or an `EXDATE`.
- What Ismou can't hold is undone, with a notification: changing one occurrence of a series, a rule Ismou has no words for (a monthly "2nd Tuesday"), a change Ismou refuses. The event comes back as Ismou has it.
- The Birthdays calendar, as on the web (`BirthdaySync`): built from the account's contacts (the calendar's token reads `contacts.contact`), each birthday a yearly all-day event, read-only. It is there only while the account has contacts; its calendar (`_SYNC_ID` `birthdays`) and events (`birthday:<contact>`) are never sent to Ismou.

## Contacts

A sync adapter of `com.android.contacts` (`modules/contacts-sync`): any contacts app shows Ismou's contacts (every provider of `contacts.contact`), and what it creates or changes goes to Ismou. Its `EditSchema` (`ismou_contacts.xml`) tells contacts apps what an Ismou contact holds (`contacts.contact` version 2): every part of the name, a nickname, phones, emails, addresses, websites, dates and relations with their types (or a label of their own), a company with its department and job title, a birthday, a note and a photo. Contacts apps read it from the app whose authenticator Android uses, any of them: the account module carries it in every app (`ContactsStructureService`, which only holds it). Contacts apps refuse a schema whose name leaves out a part (prefix, middle name, suffix, phonetic names) or that declares no photo: they then show Ismou contacts as stored on the phone, read-only, and never offer Ismou to store new ones.

- `ContactMapping.kt` maps Android's rows and types to the contract's: a type Ismou has no word for goes as a label of its own. Anything Ismou doesn't hold (IM, SIP, groups) stays on the device.
- Favorites are Android's starred contacts.
- Photos: a contact whose avatar is a picture gets it on the device (`SYNC3` holds the file it came from); a drawn face is no photo there. A photo set on the device stays on the device.
- New contacts go to the contacts app (or the first provider taking new ones).
- A birthday without its year is kept on 1904 in Ismou, as the Google bridge does.
- A change Ismou refuses is undone, with a notification.

## Drive

- The app's screens: in its drawer, the account's drive and what is shared with it; over them, folders, search and the account. Upload, new folder, rename, trash, open in another app, share.
- A documents provider (`modules/drive-provider`): the drive in the Files app and every app picking or saving a file. Files open from a copy in the cache; one opened for writing goes back to Ismou as a new version (`replace-content`) when the app closes it. Deleting moves to the trash.
- The screens and the provider share one repository (`DriveRepository`): an item's id (`<provider>/<owner>/<id>|<via>`) names it to both.

## Artemis

The assistant of the Ismou app Artemis (`apps/artemis`), its web client's behaviour drawn for the phone: in its drawer a new conversation, the search, the projects and the conversations (a long press on one: rename, move to a project, delete); over them, the search, a project (its conversations and files), the settings (preferences, memory, skills, and for administrators the services' keys) and the account.

- It talks to Artemis's API (`ARTEMIS_API_PATHS` of `@ismou-workspace/artemis-contracts`) with an app token of the device's account (above), as a Bearer. `ArtemisAccessProvider` reaches Artemis once, then renews the token every four minutes and when the app comes back; until it is reached, `AccessGate` says why (allow Artemis in the browser, no Artemis on this Ismou, unreachable).
- An answer being written streams as server-sent events (`expo/fetch`), followed again when the stream drops; the conversation is read again once it ends.
- Its visuals (pictures, products, specs, charts) are drawn natively; Mermaid diagrams show as their source. Files open in the phone's app for their kind, downloaded to the cache first.
- Its texts are the web client's, word for word (`src/texts`), and the phone's own (`phone`).

## JavaScript

- `@ismou-workspace/mobile-account`: `useIsmouAccount()`, `signIn(server?)`, `signOut()`, `getAccessToken(scope)`, `invalidateAccessToken(token)`, `getAppUrl(app)`.
- `@ismou-workspace/mobile-native-core`: `syncNow(authority)`, `getSyncStatus(authority)`.
- `@ismou-workspace/mobile-drive-provider`: the drive's items and what the screens do with them.
- `@ismou-workspace/mobile-ui` (`packages/ui-native`): the apps' design system and the screens they share. See below.

## Screens

The apps follow the platform's [design system](https://github.com/ismou-workspace/sdk/blob/main/docs/design-system.md), drawn for phones by `@ismou-workspace/mobile-ui`: its rules are binding here as on the web.

- **Apps assemble, `mobile-ui` draws.** An app's screen only puts its components together: no colours, radii, fonts or hand-styled controls in apps. Anything visual used twice, or missing a feature, goes into `mobile-ui`.
- **Tokens come from the web.** `scripts/sync-design-tokens.mjs` copies the colours (OKLCH turned into hex), radii, app marks and file icons of `@ismou-workspace/ui` (the SDK's `packages/ui/src`) into `theme/design-tokens.ts`: run it after the design system changes, never edit that file. Each app's primary is its mark's (Drive violet, Calendar green, Contacts orange, Artemis pink). Light only, as the web.
- **The frame.** `IsmouApp` is every app's root (Geist, gestures, keyboard, safe areas, and the layer where sheets, dialogs and toasts draw), `AccountGate` its sign-in. A `Screen` is the canvas (tinted, washed with the primary) with the one `TopBar` (drawer button or back arrow, title, actions), its content in a white `Panel`. An app with places has a drawer (`Sidebar`: its mark and name, its places, the account), which a swipe opens from anywhere.
- **Navigation** is Expo Router's (`src/app/` of each app): the drawer, and native stacks over it, so Android's back and its predictive preview work as designed.
- **Components**: `Button`, `IconButton`, `Input`, `TextArea`, `Field`, `Switch` and `SwitchRow`, `ColorChoice`, `Badge`, `Alert`, `Row` (lists), `SettingsGroup` and `SettingsRow`, `EmptyState`, `Skeleton`, `Fab`, `PanelScroll`, `Sheet`, `ActionSheet`, `ChoiceSheet` and `TextSheet` (dragged down to close, above the keyboard), `ConfirmDialog`, `showToast`, `AppMark`, `FileTypeIcon`, `AccountAvatar`. Icons are Phosphor's, listed in `icons.ts` (one import each: add an icon there before using it).
- **A conversation with an assistant** (the web's chat, Artemis's): `ChatThread` (the messages from the bottom up, the composer lifted with the keyboard), `ChatMessage` and `ChatBubble`, `MessageActions` and `BranchPicker`, `ChatActivity` (thinking, tools), `Markdown` (fenced blocks drawn by the app), `CodeBlock`, `ChatComposer` (attachments, dictation with its waveform, send and stop), `SourceBadge`, `AttachmentChip`, `Mascot`, and the visuals `PictureStrip`, `ProductCards`, `SpecSheet`, `TrendChart`.
- **Shared screens**: the sign-in, the account (`AccountScreen`), and a bridge app's home (`BridgeScreen`: what it does, the access its sync needs, how the sync goes, the phone's app showing the rest).

## Kotlin

`modules/native-core` (`net.ismou.core`): `IsmouAccounts` (the account and its user data), `AccountTokens` (an app's tokens), `CoreApi` (the core's entity API: list, read, create, update, delete, operations, with the token it needs and one retry on a refused token), `IsmouSyncAdapter` (what the sync adapters share), `SyncStatus`, `SyncNotifier`.
