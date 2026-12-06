package net.ismou.contacts.sync

import android.accounts.Account
import android.content.ContentProviderClient
import android.content.ContentProviderOperation
import android.content.ContentUris
import android.content.ContentValues
import android.content.SyncResult
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.provider.ContactsContract
import android.provider.ContactsContract.CommonDataKinds.Photo
import android.provider.ContactsContract.Data
import android.provider.ContactsContract.RawContacts
import android.util.Log
import net.ismou.core.CoreApi
import net.ismou.core.CoreException
import net.ismou.core.Entity
import net.ismou.core.EntityPointer
import net.ismou.core.EntityRef
import net.ismou.core.ProviderSummary
import net.ismou.core.SyncNotifier
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.net.HttpURLConnection
import java.net.URL

/** A raw contact Android's contacts changed, to send to Ismou. */
private data class ChangedContact(
  val id: Long,
  val sourceId: String?,
  val deleted: Boolean,
  val via: EntityPointer?,
  val starred: Boolean,
)

/**
 * Syncs the Ismou contacts of [account] with Android's contacts provider: changes made on the
 * device go up, then contacts come down. One raw contact per Ismou contact, holding what
 * `contacts.contact` holds (`ContactMapping`); anything else stays on the device.
 *
 * A contact's photo comes down when it is a picture (an avatar of kind `file`); a drawn face is
 * no photo here. A photo set on the device stays on the device.
 *
 * Columns the sync keeps on raw contacts: `SOURCE_ID` the contact's key, `SYNC1` its Ismou
 * version (`updatedAt`), `SYNC2` the share (`via`), `SYNC3` the file of the photo it wrote.
 */
class ContactsSync(
  private val provider: ContentProviderClient,
  private val account: Account,
  private val api: CoreApi,
  private val notifier: SyncNotifier,
) {
  private val rawContactsUri = syncAdapter(RawContacts.CONTENT_URI)
  private val dataUri = syncAdapter(Data.CONTENT_URI)
  private val accountSelection = "${RawContacts.ACCOUNT_NAME}=? AND ${RawContacts.ACCOUNT_TYPE}=?"
  private val accountArgs = arrayOf(account.name, account.type)

  suspend fun run(result: SyncResult): Int {
    showUngrouped()
    // Where new contacts go: the providers this list names.
    val providers = api.list(CONTACT_TYPE).providers
    pushContacts(providers, result)
    return pullContacts(result)
  }

  // Up -------------------------------------------------------------------------------------

  private suspend fun pushContacts(providers: List<ProviderSummary>, result: SyncResult) {
    val changed =
      provider
        .query(
          rawContactsUri,
          arrayOf(RawContacts._ID, RawContacts.SOURCE_ID, RawContacts.DELETED, RawContacts.SYNC2, RawContacts.STARRED),
          "$accountSelection AND (${RawContacts.DIRTY}=1 OR ${RawContacts.DELETED}=1)",
          accountArgs,
          null,
        )?.use { cursor ->
          generateSequence {
            if (!cursor.moveToNext()) return@generateSequence null
            ChangedContact(
              id = cursor.getLong(0),
              sourceId = if (cursor.isNull(1)) null else cursor.getString(1),
              deleted = cursor.getInt(2) == 1,
              via = if (cursor.isNull(3)) null else pointerOf(cursor.getString(3)),
              starred = cursor.getInt(4) == 1,
            )
          }.toList()
        }.orEmpty()
    for (contact in changed) {
      val input = if (contact.deleted) null else inputOf(contact)
      try {
        push(contact, input, providers)
        result.stats.numUpdates++
      } catch (refused: CoreException) {
        if (!refused.isRefusal) throw refused
        Log.i(TAG, "Ismou refused ${contact.id}: ${refused.status} ${refused.message}")
        revert(contact)
        notifier.notSaved(
          input?.let { "${it.optString("firstName")} ${it.optString("lastName")}".trim() },
          unsupported = false,
        )
      }
    }
  }

  private suspend fun push(contact: ChangedContact, input: JSONObject?, providers: List<ProviderSummary>) {
    val ref = contact.sourceId?.let { EntityRef.fromKey(CONTACT_TYPE, it) }
    if (contact.deleted || input == null) {
      if (ref != null) {
        try {
          api.delete(ref, contact.via)
        } catch (gone: CoreException) {
          if (!gone.isNotFound) throw gone
        }
      }
      provider.delete(ContentUris.withAppendedId(rawContactsUri, contact.id), null, null)
      return
    }
    val entity =
      if (ref == null) {
        val target =
          providers.firstOrNull { it.id == CONTACTS_APP && it.consented }
            ?: providers.firstOrNull { it.consented && "create" in it.operations }
            ?: throw CoreException(409, "No app takes new contacts.")
        api.create(CONTACT_TYPE, target.id, input)
      } else {
        api.update(ref, input, contact.via)
      }
    provider.update(
      ContentUris.withAppendedId(rawContactsUri, contact.id),
      ContentValues().apply {
        put(RawContacts.SOURCE_ID, entity.ref.key())
        put(RawContacts.SYNC1, entity.updatedAt)
        put(RawContacts.SYNC2, entity.via?.toString())
        put(RawContacts.DIRTY, 0)
      },
      null,
      null,
    )
  }

  /** Undoes a change Ismou refused: the pull writes the contact back as Ismou has it. */
  private fun revert(contact: ChangedContact) {
    val uri = ContentUris.withAppendedId(rawContactsUri, contact.id)
    if (contact.sourceId == null) {
      provider.delete(uri, null, null)
      return
    }
    provider.update(
      uri,
      ContentValues().apply {
        put(RawContacts.DIRTY, 0)
        put(RawContacts.DELETED, 0)
        putNull(RawContacts.SYNC1)
      },
      null,
      null,
    )
  }

  /** What the device holds for a raw contact, as Ismou takes it. */
  private fun inputOf(contact: ChangedContact): JSONObject {
    val reader = ContactReader()
    provider
      .query(
        dataUri,
        DATA_COLUMNS,
        "${Data.RAW_CONTACT_ID}=?",
        arrayOf(contact.id.toString()),
        "${Data.IS_PRIMARY} DESC, ${Data._ID}",
      )?.use {
        while (it.moveToNext()) {
          // `data15` and blobs aside: a photo's bytes are never read as text.
          val values = (1..10).map { column -> runCatching { if (it.isNull(column)) null else it.getString(column) }.getOrNull() }
          reader.read(it.getString(0), values)
        }
      }
    return reader.input(contact.starred)
  }

  // Down -----------------------------------------------------------------------------------

  private suspend fun pullContacts(result: SyncResult): Int {
    val remote = api.list(CONTACT_TYPE).entities.associateBy { it.ref.key() }

    data class Local(val id: Long, val version: String?, val dirty: Boolean)
    val locals = mutableMapOf<String, Local>()
    provider
      .query(
        rawContactsUri,
        arrayOf(RawContacts._ID, RawContacts.SOURCE_ID, RawContacts.SYNC1, RawContacts.DIRTY, RawContacts.DELETED),
        "$accountSelection AND ${RawContacts.SOURCE_ID} IS NOT NULL",
        accountArgs,
        null,
      )?.use {
        while (it.moveToNext()) {
          locals[it.getString(1)] =
            Local(it.getLong(0), if (it.isNull(2)) null else it.getString(2), it.getInt(3) == 1 || it.getInt(4) == 1)
        }
      }

    val operations = ArrayList<ContentProviderOperation>()
    /** The contacts written: their photos follow, once they exist. */
    val written = mutableListOf<Entity>()
    for ((key, entity) in remote) {
      val local = locals.remove(key)
      if (local != null && (local.dirty || local.version == entity.updatedAt)) continue
      written += entity
      val rows = dataRowsOf(entity.data)
      if (local != null) {
        result.stats.numUpdates++
        operations += ContentProviderOperation.newUpdate(ContentUris.withAppendedId(rawContactsUri, local.id)).withValues(versionOf(entity)).build()
        operations +=
          ContentProviderOperation
            .newDelete(dataUri)
            .withSelection(
              "${Data.RAW_CONTACT_ID}=? AND ${Data.MIMETYPE} IN (${SYNCED_MIMETYPES.joinToString(",") { "?" }})",
              arrayOf(local.id.toString(), *SYNCED_MIMETYPES),
            ).build()
        rows.forEach { operations += ContentProviderOperation.newInsert(dataUri).withValues(it).withValue(Data.RAW_CONTACT_ID, local.id).build() }
      } else {
        result.stats.numInserts++
        val index = operations.size
        operations +=
          ContentProviderOperation
            .newInsert(rawContactsUri)
            .withValues(versionOf(entity))
            .withValue(RawContacts.ACCOUNT_NAME, account.name)
            .withValue(RawContacts.ACCOUNT_TYPE, account.type)
            .withValue(RawContacts.SOURCE_ID, key)
            .build()
        rows.forEach {
          operations += ContentProviderOperation.newInsert(dataUri).withValues(it).withValueBackReference(Data.RAW_CONTACT_ID, index).build()
        }
      }
      if (operations.size >= BATCH) apply(operations)
    }
    for (stale in locals.values) {
      if (stale.dirty) continue
      result.stats.numDeletes++
      operations += ContentProviderOperation.newDelete(ContentUris.withAppendedId(rawContactsUri, stale.id)).build()
      if (operations.size >= BATCH) apply(operations)
    }
    apply(operations)
    for (entity in written) {
      try {
        syncPhoto(entity)
      } catch (failed: Exception) {
        // A photo that doesn't come is no reason to fail the contacts: the next change retries.
        Log.w(TAG, "No photo for ${entity.ref.key()}: ${failed.message}")
      }
    }
    return remote.size
  }

  private fun versionOf(entity: Entity) =
    ContentValues().apply {
      put(RawContacts.SYNC1, entity.updatedAt)
      put(RawContacts.SYNC2, entity.via?.toString())
      put(RawContacts.STARRED, if (entity.data.optBoolean("favorite")) 1 else 0)
      put(RawContacts.DIRTY, 0)
    }

  /**
   * The contact's photo: its picture, when it has one the sync hasn't written yet. Its drawn face
   * is none: the photo the sync wrote goes; one set on the device stays.
   */
  private fun syncPhoto(entity: Entity) {
    val avatar = entity.data.optJSONObject("avatar")
    val fileId = if (avatar?.optString("kind") == "file") avatar.optString("fileId") else null
    val (rawId, written) =
      provider
        .query(rawContactsUri, arrayOf(RawContacts._ID, RawContacts.SYNC3), "$accountSelection AND ${RawContacts.SOURCE_ID}=?", accountArgs + entity.ref.key(), null)
        ?.use { if (it.moveToFirst()) it.getLong(0) to (if (it.isNull(1)) null else it.getString(1)) else null }
        ?: return
    if (fileId == written) return
    if (fileId == null) {
      // Drawn: the picture the sync wrote goes.
      deletePhotos(rawId)
      markPhoto(rawId, null)
      return
    }
    val bytes = jpegOf(download(avatar!!.optString("url"))) ?: return
    deletePhotos(rawId)
    provider.insert(
      dataUri,
      ContentValues().apply {
        put(Data.RAW_CONTACT_ID, rawId)
        put(Data.MIMETYPE, Photo.CONTENT_ITEM_TYPE)
        put(Photo.PHOTO, bytes)
      },
    )
    markPhoto(rawId, fileId)
  }

  private fun deletePhotos(rawId: Long) {
    provider.delete(dataUri, "${Data.RAW_CONTACT_ID}=? AND ${Data.MIMETYPE}=?", arrayOf(rawId.toString(), Photo.CONTENT_ITEM_TYPE))
  }

  private fun markPhoto(rawId: Long, fileId: String?) {
    provider.update(
      ContentUris.withAppendedId(rawContactsUri, rawId),
      ContentValues().apply { put(RawContacts.SYNC3, fileId) },
      null,
      null,
    )
  }

  /** A public file of the core (an avatar's URL): no token needed. */
  private fun download(url: String): ByteArray {
    val connection = URL(url).openConnection() as HttpURLConnection
    connection.connectTimeout = TIMEOUT_MS
    connection.readTimeout = TIMEOUT_MS
    try {
      if (connection.responseCode != 200) throw IllegalStateException("HTTP ${connection.responseCode}")
      return connection.inputStream.use { it.readBytes() }
    } finally {
      connection.disconnect()
    }
  }

  /** The picture as a JPEG, which every contacts app reads (Ismou keeps WebP). */
  private fun jpegOf(bytes: ByteArray): ByteArray? {
    val bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.size) ?: return null
    return ByteArrayOutputStream().use { out ->
      bitmap.compress(Bitmap.CompressFormat.JPEG, JPEG_QUALITY, out)
      bitmap.recycle()
      out.toByteArray()
    }
  }

  private fun apply(operations: ArrayList<ContentProviderOperation>) {
    if (operations.isEmpty()) return
    provider.applyBatch(ArrayList(operations))
    operations.clear()
  }

  /** Contacts in no group are shown: Ismou has no groups. */
  private fun showUngrouped() {
    val settings = syncAdapter(ContactsContract.Settings.CONTENT_URI)
    val values =
      ContentValues().apply {
        put(ContactsContract.Settings.ACCOUNT_NAME, account.name)
        put(ContactsContract.Settings.ACCOUNT_TYPE, account.type)
        put(ContactsContract.Settings.UNGROUPED_VISIBLE, 1)
        put(ContactsContract.Settings.SHOULD_SYNC, 1)
      }
    runCatching { provider.insert(settings, values) }
  }

  private fun syncAdapter(uri: Uri): Uri =
    uri
      .buildUpon()
      .appendQueryParameter(ContactsContract.CALLER_IS_SYNCADAPTER, "true")
      .appendQueryParameter(RawContacts.ACCOUNT_NAME, account.name)
      .appendQueryParameter(RawContacts.ACCOUNT_TYPE, account.type)
      .build()

  companion object {
    private const val TAG = "IsmouContactsSync"
    const val CONTACT_TYPE = "contacts.contact"

    /** New contacts go to the contacts app, when the account uses it. */
    private const val CONTACTS_APP = "contacts"
    private const val BATCH = 200
    private const val TIMEOUT_MS = 15_000
    private const val JPEG_QUALITY = 90

    private fun pointerOf(value: String): EntityPointer? =
      value.split(":", limit = 2).takeIf { it.size == 2 }?.let { EntityPointer(it[0], it[1]) }
  }
}
