# Ismou Contacts on Android

The account's contacts in the phone's address book, both ways: an Android sync adapter (`modules/contacts-sync`) that the device account runs, and a screen that turns it on and follows it (`apps/contacts`). Signing in: `cross-app-sign-in.md`.

## The sync

Changes made on the phone go up first, so a contact pulled down never overwrites one not sent yet; then the core's contacts come down, and those gone from the core leave the phone. The core is the source of truth: a change it refuses is undone on the phone. Only the account's own contacts sync.

- A contact the account may only view is given to Android as read-only.
- A favourite (`STARRED`) is the reader's own: a change on the phone calls the `star` operation, never an update, so a read-only contact can be a favourite.
- After each sync, and when it is switched on, off or refused, the phone reports its state to Contacts (`PUT /api/phone-syncs/:deviceId`), which shows it on the web. A report that fails is dropped: the next one says the same. Sign-out removes it.
- Turning the sync off takes its contacts off the phone; a change not sent yet stays.

## Photos

- From the core: a photo comes down when its `fileId` differs from the one last put on the phone; a generated face removes only a photo the sync had put there (generated faces are not copied: they would replace the phone's initials with art nobody chose).
- From the phone: a photo whose SHA-256 differs from the last one sent or received goes up as JPEG (1024 px at most, lowered until it fits); a photo removed on the phone asks the core for a generated face. A provider without both operations keeps its photos local.
- A photo changed on both sides between two syncs: the phone's goes up first and wins that round.
- A photo that fails is tried again by the next sync and never stops the others.

The decisions are `PhotoPlan.kt`, tested on the JVM; what is kept of them is in the raw contact's sync columns.
