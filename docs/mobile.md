# Ismou on Android

## One account for the three apps

The device has one Ismou account, an Android account of type `net.ismou.account`. Every Ismou app declares the same authenticator (`modules/account`); Android uses the one of the app installed first, and the others reach the account through it, since they are signed with the same key. Signing in from any app signs the three in; signing out signs the three out.

The apps are one OAuth client of the core, `ismou-mobile`: public, with PKCE and pushed authorization requests, coming back to each app's own address (`net.ismou.drive:/oauth`, ...). Every core enrolls it, built in (its manifest is the core's `api/src/modules/native-clients/built-in-native-clients.json`); each person consents to it on first sign-in.

- Signing in asks for every permission the three apps use, and `offline_access`: the core gives a refresh token, which survives signing out of the browser. It is the account's password, kept by Android.
- Sign-in runs in its own task (`SignInActivity`, in the app whose authenticator Android uses): the browser's answer comes back to it whichever app asked.
- Each app asks the authenticator for tokens of its own scope (`drive`, `calendar`, `contacts`: `TokenScope.kt`). The authenticator mints them from the refresh token, narrowed to that scope, one refresh at a time: the refresh token rotates on each, and a replayed one revokes the grant.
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

A sync adapter of `com.android.contacts` (`modules/contacts-sync`): any contacts app shows Ismou's contacts (every provider of `contacts.contact`), and what it creates or changes goes to Ismou. Its `EditSchema` (`ismou_contacts.xml`) tells contacts apps what an Ismou contact holds (`contacts.contact` version 2): every part of the name, a nickname, phones, emails, addresses, websites, dates and relations with their types (or a label of their own), a company with its department and job title, a birthday, a note and a photo. Contacts apps read it from the app whose authenticator Android uses, any of the three: the account module carries it in every app (`ContactsStructureService`, which only holds it). Contacts apps refuse a schema whose name leaves out a part (prefix, middle name, suffix, phonetic names) or that declares no photo: they then show Ismou contacts as stored on the phone, read-only, and never offer Ismou to store new ones.

- `ContactMapping.kt` maps Android's rows and types to the contract's: a type Ismou has no word for goes as a label of its own. Anything Ismou doesn't hold (IM, SIP, groups) stays on the device.
- Favorites are Android's starred contacts.
- Photos: a contact whose avatar is a picture gets it on the device (`SYNC3` holds the file it came from); a drawn face is no photo there. A photo set on the device stays on the device.
- New contacts go to the contacts app (or the first provider taking new ones).
- A birthday without its year is kept on 1904 in Ismou, as the Google bridge does.
- A change Ismou refuses is undone, with a notification.

## Drive

- The app's screens: the drive's top (the account's items and those shared with it), folders, search, upload, new folder, rename, trash, open in another app, share.
- A documents provider (`modules/drive-provider`): the drive in the Files app and every app picking or saving a file. Files open from a copy in the cache; one opened for writing goes back to Ismou as a new version (`replace-content`) when the app closes it. Deleting moves to the trash.
- The screens and the provider share one repository (`DriveRepository`): an item's id (`<provider>/<owner>/<id>|<via>`) names it to both.

## JavaScript

- `@ismou-workspace/mobile-account`: `useIsmouAccount()`, `signIn(server?)`, `signOut()`, `getAccessToken(scope)`, `invalidateAccessToken(token)`.
- `@ismou-workspace/mobile-native-core`: `syncNow(authority)`, `getSyncStatus(authority)`.
- `@ismou-workspace/mobile-drive-provider`: the drive's items and what the screens do with them.

## Kotlin

`modules/native-core` (`net.ismou.core`): `IsmouAccounts` (the account and its user data), `AccountTokens` (an app's tokens), `CoreApi` (the core's entity API: list, read, create, update, delete, operations, with the token it needs and one retry on a refused token), `IsmouSyncAdapter` (what the sync adapters share), `SyncStatus`, `SyncNotifier`.
