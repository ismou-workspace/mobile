package net.ismou.contacts

import android.accounts.Account
import android.content.ContentProviderClient
import android.content.Context
import android.content.SyncResult
import android.util.Log
import net.ismou.contacts.sync.R
import net.ismou.core.CoreApi
import net.ismou.core.CoreException
import net.ismou.core.Entity
import net.ismou.core.EntityRef
import net.ismou.core.IsmouAccounts
import net.ismou.core.IsmouSyncAdapter
import net.ismou.core.TokenScope
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.IOException
import java.util.UUID

private const val TAG = "ContactsSync"
private const val CONTACT_TYPE = "contacts.contact"

/** The contact's operations setting its picture: a photo, or a generated face (which deletes the photo). */
private const val PHOTO_OPERATION = "photo"
private const val AVATAR_OPERATION = "avatar"

/**
 * Syncs the device account's contacts with the phone's address book. Changes made on the phone go
 * up first, so a contact pulled down never overwrites one not sent yet; then the core's contacts
 * come down, and those gone from the core leave the phone.
 *
 * Only the account's own contacts sync: the ones others share with it stay in their owner's app.
 * The core is the source of truth: a change it refuses is undone on the phone.
 *
 * Photos follow the same two steps: a photo set or removed on the phone goes up with its contact;
 * the core's photo comes down when it isn't the one the phone holds. A photo that fails is tried
 * again by the next sync and never stops the others.
 */
class ContactsSyncAdapter(context: Context) : IsmouSyncAdapter(context, TokenScope.CONTACTS) {
  override suspend fun sync(
    account: Account,
    provider: ContentProviderClient,
    api: CoreApi,
    result: SyncResult,
  ): Int {
    val accountId =
      IsmouAccounts.accountIdOf(context, account) ?: throw IllegalStateException("${account.name} has no account id.")
    val device = DeviceContacts(provider, account, context.getString(R.string.ismou_contacts_untitled))
    pushLocal(device, api)
    return pullRemote(device, api, accountId)
  }

  /** Sends what changed on the phone: new contacts, edits, deletions. */
  private suspend fun pushLocal(device: DeviceContacts, api: CoreApi) {
    for (row in device.rows()) {
      if (!row.dirty) continue
      val sourceId = row.sourceId
      try {
        when {
          row.deleted -> {
            sourceId?.let { api.delete(refOf(it)) }
            device.remove(row.id)
          }
          sourceId == null -> {
            val entity = api.create(CONTACT_TYPE, providerOf(api), device.read(row))
            device.markSynced(row.id, entity)
            pushPhoto(device, api, row, entity.ref)
          }
          else -> {
            val entity = api.update(refOf(sourceId), device.read(row))
            device.markSynced(row.id, entity)
            pushPhoto(device, api, row, entity.ref)
          }
        }
      } catch (failure: CoreException) {
        if (row.deleted && failure.isNotFound) {
          // Already gone at the core: the phone follows.
          device.remove(row.id)
          continue
        }
        if (!failure.isRefusal) throw failure
        // Refused: an existing contact takes the core's version back; a new one stays on the phone to try again.
        Log.w(TAG, "The core refused a change to ${sourceId ?: "a new contact"}: ${failure.message}")
        if (sourceId != null) device.forget(row.id)
      }
    }
  }

  /** Brings the phone's contacts of the account to the core's: what it holds, and no more. */
  private suspend fun pullRemote(device: DeviceContacts, api: CoreApi, accountId: String): Int {
    val listing = api.list(CONTACT_TYPE)
    val answering = listing.providers.filter { it.available }.map { it.id }.toSet()
    val remote = listing.entities.filter { it.ref.ownerId == accountId }.associateBy { it.ref.key() }

    val linked = device.rows().mapNotNull { row -> row.sourceId?.let { it to row } }.toMap()

    // Gone from the core, while its provider answers: gone from the phone too.
    for ((key, row) in linked) {
      if (row.dirty || key in remote) continue
      val ref = EntityRef.fromKey(CONTACT_TYPE, key) ?: continue
      if (ref.providerId in answering) device.remove(row.id)
    }

    for ((key, entity) in remote) {
      val row = linked[key]
      val favorite = entity.data.optBoolean("favorite")
      val id =
        when {
          row == null -> device.insert(entity.data, key, entity.updatedAt, favorite)
          !row.dirty && row.sync1 != entity.updatedAt -> device.replace(row.id, entity.data, key, entity.updatedAt, favorite).let { row.id }
          else -> row.id
        }
      // A change still waiting on the phone isn't overwritten: its photo goes up first, next time.
      if (row?.dirty != true) pullPhoto(device, api, id, row?.sync3, entity)
    }
    return remote.size
  }

  /** Brings the core's photo of [entity] to raw contact [id], which holds the one of `fileId` [onPhone]. */
  private suspend fun pullPhoto(device: DeviceContacts, api: CoreApi, id: Long, onPhone: String?, entity: Entity) {
    val fileId = fileIdOf(entity)
    try {
      when (photoPull(fileId, onPhone)) {
        PhotoPull.Nothing -> Unit
        PhotoPull.Clear -> device.clearPhoto(id)
        PhotoPull.Download -> {
          val address = entity.data.optJSONObject("avatar")?.optString("url").orEmpty()
          device.setPhoto(id, api.download(address, DOWNLOAD_MAX_BYTES), requireNotNull(fileId))
        }
      }
    } catch (failure: CoreException) {
      Log.w(TAG, "The photo of ${entity.ref.key()} didn't come down: ${failure.message}")
    } catch (failure: IOException) {
      Log.w(TAG, "The photo of ${entity.ref.key()} didn't come down: ${failure.message}")
    } catch (failure: IllegalArgumentException) {
      Log.w(TAG, "The photo of ${entity.ref.key()} has no address: ${failure.message}")
    }
  }

  /**
   * Sends the photo of raw contact [row] if it changed on the phone since the last sync, for the
   * contact [ref] now at the core. A provider without the operations refuses: the photo stays on the phone.
   */
  private suspend fun pushPhoto(device: DeviceContacts, api: CoreApi, row: RawRow, ref: EntityRef) {
    try {
      val photo = device.photoBytes(row.id)
      val hash = photo?.let(::sha256Hex)
      when (photoPush(hash, row.sync4)) {
        PhotoPush.Nothing -> return
        PhotoPush.Upload -> {
          val jpeg = jpegForUpload(requireNotNull(photo)) ?: return
          val body =
            MultipartBody.Builder()
              .setType(MultipartBody.FORM)
              .addFormDataPart("file", "photo.jpg", jpeg.toRequestBody("image/jpeg".toMediaType()))
              .build()
          api.operation(ref, PHOTO_OPERATION, build = { put(body) }).use { response ->
            if (!response.isSuccessful) throw api.errorOf(response.code, response.body?.string().orEmpty())
          }
        }
        PhotoPush.Remove -> {
          val body = JSONObject().put("seed", UUID.randomUUID().toString()).toString().toRequestBody("application/json".toMediaType())
          api.operation(ref, AVATAR_OPERATION, build = { post(body) }).use { response ->
            if (!response.isSuccessful) throw api.errorOf(response.code, response.body?.string().orEmpty())
          }
        }
      }
      val entity = api.read(ref)
      device.markVersion(row.id, entity.updatedAt)
      device.markPhoto(row.id, fileIdOf(entity), hash)
    } catch (failure: CoreException) {
      Log.w(TAG, "The photo of ${ref.key()} didn't go up: ${failure.message}")
    } catch (failure: IOException) {
      Log.w(TAG, "The photo of ${ref.key()} didn't go up: ${failure.message}")
    }
  }

  /** The `fileId` of the contact's photo at the core; `null` when its avatar is a generated face. */
  private fun fileIdOf(entity: Entity): String? =
    entity.data.optJSONObject("avatar")?.takeIf { it.optString("kind") == "file" }?.optString("fileId")?.ifEmpty { null }

  /** A provider of the core that keeps new contacts, for one made on the phone. */
  private suspend fun providerOf(api: CoreApi): String =
    api.list(CONTACT_TYPE).providers.firstOrNull { it.consented && it.available }?.id
      ?: throw CoreException(409, "No app of Ismou keeps new contacts.")

  private fun refOf(sourceId: String): EntityRef =
    EntityRef.fromKey(CONTACT_TYPE, sourceId) ?: throw IllegalStateException("Bad sync id: $sourceId")
}
