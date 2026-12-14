# Plan: syncing contact photos

Status: **implemented** (decisions below as approved). Code: `PhotoPlan.kt` (decisions, tested in `PhotoPlanTest.kt`), `PhotoImage.kt`, `DeviceContacts.kt` (photo rows, `SYNC3`/`SYNC4`), `ContactsSyncAdapter.kt` (`pushPhoto`, `pullPhoto`), `CoreApi.download`. To walk through on a device: the last section.

Today the Contacts app syncs every field of a contact except its picture: the phone keeps its own photo row untouched (`DeviceContacts.replace` spares `Photo` and `GroupMembership` rows) and never sends it. This plan adds the photo, both ways.

## What the platform gives us

- A contact's `avatar` is either `{ kind: 'generated', seed }` (a face drawn from a seed, nothing stored) or `{ kind: 'file', fileId, url }`: a WebP of at most 512 px, without metadata, at a **public, unguessable URL** (no token needed to download it).
- Two operations, offered only by providers implementing both:
  - `photo`: `PUT` multipart (`file`: PNG, JPEG or WebP, up to `MAX_IMAGE_UPLOAD_BYTES`) → `204`; the photo becomes the avatar.
  - `avatar`: `POST { seed }` → `204`; a generated face, any photo deleted.
- Neither operation says what the new `fileId` is: read the contact again after it.
- Android keeps a photo as a `Photo` data row of the raw contact. Writing its `PHOTO` column (bytes) makes the contacts provider build the thumbnail and the display photo (up to 720 px) itself. A photo changed by the user marks the raw contact `DIRTY`, like any other data.
- `CoreApi` already has `operation(...)`, which returns the raw response; it lacks a download of a public URL and a multipart body.

## Behaviour

**Core to phone (pull).** For each of the account's own contacts, on every sync (the list already carries `avatar`, so this costs nothing more):

- `avatar.kind == file` and its `fileId` differs from the one last put on the phone: download it, write the `Photo` row (replacing ours), remember the `fileId`.
- `avatar.kind == generated` and the phone's photo is one we put there: remove it, the phone then shows its own initials. A photo the user set on the phone and never sent is not ours: it is sent (below), not removed.

**Phone to core (push).** For each `DIRTY` raw contact, besides its fields:

- Read the display photo, hash it (SHA-256). Equal to the hash we last sent or received: nothing. Different: re-encode to JPEG (at most 1024 px, quality 85), `photo` operation, read the contact again for its new `fileId` and `updatedAt`.
- Photo gone on the phone while the core has one: `avatar` operation with a new random seed (the face is drawn, the file is deleted).
- Provider without both operations (a Google bridge, say): skip, keep the photo local, log it. Nothing fails.

**Order and conflicts.** Same as the fields: push first, then pull, the core is the source of truth. A photo changed on both sides between two syncs: the phone's goes up first, so it wins that round; a refused upload (4xx) means the core's photo comes back down.

**What we do not do.** Generated faces are not copied to the phone (they would replace the phone's initials with art the person never chose). Contacts shared by others are not synced at all, so neither are their photos.

## Where the state lives

Raw-contact sync columns, written through the sync-adapter URI (which does not set `DIRTY`, so our own writes never loop):

| Column  | Holds                                                          |
| ------- | -------------------------------------------------------------- |
| `SYNC1` | the core's `updatedAt` (already used)                          |
| `SYNC3` | the `fileId` of the photo last put on the phone, empty if none |
| `SYNC4` | the SHA-256 of the photo last sent or received                 |

`SYNC2` stays free.

## Changes

1. **`native-core`** (`CoreApi.kt`): `download(url, maxBytes)` (unauthenticated, size-capped, no redirect to another host) and a multipart upload for `operation`.
2. **`contacts-sync` / `DeviceContacts.kt`**: read a raw contact's display photo bytes (`Data.PHOTO_FILE_ID` → `DisplayPhoto.CONTENT_URI`, falling back to the `PHOTO` thumbnail), write or remove its `Photo` row, read and write `SYNC3`/`SYNC4`. `RawRow` gains these two values.
3. **`ContactsSyncAdapter.kt`**: the push and pull steps above, each contact's photo in its own `try`, so one bad image never stops the sync.
4. **`ContactKinds.kt`**: nothing.
5. **App** (`apps/contacts`): no screen; the sync status line may say "photos included". A manifest change is not needed (`READ/WRITE_CONTACTS` cover it).
6. **Docs**: `docs/cross-app-sign-in.md` is unaffected; add a short "Photos" paragraph to the Contacts app's README in its own repository, not here.

No SDK, core or Contacts-app change is needed: the operations exist.

## Limits and safeguards

- Download cap 5 MB, upload cap below `MAX_IMAGE_UPLOAD_BYTES` (re-encode until it fits); 15 s timeouts.
- Photos are fetched only when `fileId` changed, and uploaded only when the hash changed: a steady-state sync makes no photo request.
- A failed photo is retried by the next sync (its marker is not updated), without failing the rest.
- The first sync after the update downloads every photo once: with many contacts it is the heavy one. It runs in the sync adapter's own process, in batches, on any network the sync already uses (Android's `SYNC_EXTRAS_*` stay as they are).

## Decisions

1. Generated faces stay off the phone.
2. A photo changed on both sides in one window: the phone's goes up first and wins that round, like the fields.
3. Uploads are re-encoded to JPEG (1024 px, quality 85, lowered if over 4.5 MB).
4. An avatar change bumps the contact's `updatedAt` (`updateAvatar`), and the contact's provider routes report it for live updates (checked in the Contacts API's code, not against a running core).
5. Tests: JVM unit tests of the decisions (`pnpm`-less: `./gradlew :ismou-workspace-mobile-contacts-sync:testDebugUnitTest` from `apps/contacts/android`), the rest by hand on a device.

## Order of work

1. `CoreApi` download and multipart (small, testable alone).
2. `DeviceContacts` photo read/write and the two sync columns.
3. Pull, then push, then the decision functions and their tests.
4. Build, install on a device, walk through: photo set on the web → appears on the phone; photo set on the phone → appears on the web; photo removed on each side; a provider without the operations; the first sync of a large address book.
