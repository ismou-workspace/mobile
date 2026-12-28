package net.ismou.contacts

import android.accounts.Account
import android.content.ContentProviderClient
import android.content.ContentProviderOperation
import android.content.ContentUris
import android.content.ContentValues
import android.database.Cursor
import android.net.Uri
import android.provider.ContactsContract
import android.provider.ContactsContract.CommonDataKinds.Email
import android.provider.ContactsContract.CommonDataKinds.Event
import android.provider.ContactsContract.CommonDataKinds.GroupMembership
import android.provider.ContactsContract.CommonDataKinds.Nickname
import android.provider.ContactsContract.CommonDataKinds.Note
import android.provider.ContactsContract.CommonDataKinds.Organization
import android.provider.ContactsContract.CommonDataKinds.Phone
import android.provider.ContactsContract.CommonDataKinds.Photo
import android.provider.ContactsContract.CommonDataKinds.Relation
import android.provider.ContactsContract.CommonDataKinds.StructuredName
import android.provider.ContactsContract.CommonDataKinds.StructuredPostal
import android.provider.ContactsContract.CommonDataKinds.Website
import android.provider.ContactsContract.Data
import android.provider.ContactsContract.RawContacts
import net.ismou.core.Entity
import org.json.JSONArray
import org.json.JSONObject

/** A raw contact of the device's Ismou account, as the sync reads it. */
internal data class RawRow(
  val id: Long,
  /** The contact's `provider/owner/id` at the core; `null` for one never sent. */
  val sourceId: String?,
  /** The core's `updatedAt` of the version the device holds. */
  val sync1: String?,
  /** The `fileId` of the core's photo last put on the phone. */
  val sync3: String?,
  /** The favourite and data last synced. */
  val mark: SyncMark,
  /** The account may only view it: Android was given it as read-only. */
  val readOnly: Boolean,
  /** The hash of the photo last sent to the core or taken from it. */
  val sync4: String?,
  /** Changed on the device since the sync last sent or took it. */
  val dirty: Boolean,
  /** Deleted on the device, waiting for the sync to delete it at the core. */
  val deleted: Boolean,
  val starred: Boolean,
)

/** The data columns of each kind, in the order their keys are read and written. */
private val NAME_KEYS = listOf("firstName", "middleName", "lastName", "prefix", "suffix", "phoneticFirstName", "phoneticMiddleName", "phoneticLastName")
private val NAME_COLUMNS =
  arrayOf(
    StructuredName.GIVEN_NAME,
    StructuredName.MIDDLE_NAME,
    StructuredName.FAMILY_NAME,
    StructuredName.PREFIX,
    StructuredName.SUFFIX,
    StructuredName.PHONETIC_GIVEN_NAME,
    StructuredName.PHONETIC_MIDDLE_NAME,
    StructuredName.PHONETIC_FAMILY_NAME,
  )
private val NAME_MAX = intArrayOf(100, 100, 100, 40, 40, 100, 100, 100)
private val ORGANIZATION_COLUMNS = arrayOf(Organization.COMPANY, Organization.DEPARTMENT, Organization.TITLE)
private val ADDRESS_KEYS = listOf("street", "poBox", "neighborhood", "city", "region", "postalCode", "country")
private val ADDRESS_COLUMNS =
  arrayOf(
    StructuredPostal.STREET,
    StructuredPostal.POBOX,
    StructuredPostal.NEIGHBORHOOD,
    StructuredPostal.CITY,
    StructuredPostal.REGION,
    StructuredPostal.POSTCODE,
    StructuredPostal.COUNTRY,
  )
private val EVENT_COLUMNS = arrayOf(Event.START_DATE, TYPE_COLUMN, LABEL_COLUMN)
private val TYPED_COLUMNS = arrayOf(TYPE_COLUMN, LABEL_COLUMN)

/** The `type` and `label` columns every typed data row shares (Android's `CommonColumns`, which is not public). */
private const val TYPE_COLUMN = "data2"
private const val LABEL_COLUMN = "data3"

/** The limits `contacts.contact` puts on what it takes, so a contact of the device is never refused for them. */
private const val COMPANY_MAX = 120
private const val NOTE_MAX = 5000
private const val NICKNAME_MAX = 100
private const val LIST_MAX = 20

/**
 * The phone's contacts of the Ismou account. A contact reads and writes as the `contacts.contact`
 * input it is (`ContactInput`), so a contact from the core and one from the device share one shape.
 * The favourite is Android's star, apart from the data.
 *
 * Every write is the sync's own (`CALLER_IS_SYNCADAPTER`): the provider doesn't count it as a
 * change made on the device.
 */
internal class DeviceContacts(
  private val provider: ContentProviderClient,
  private val account: Account,
  /** The first name of a contact that has none of its own. */
  private val untitled: String,
) {
  // Reading --------------------------------------------------------------------------------

  /** Every raw contact of the account, deleted ones included. */
  fun rows(): List<RawRow> {
    val cursor =
      provider.query(
        syncUri(RawContacts.CONTENT_URI),
        arrayOf(
          RawContacts._ID,
          RawContacts.SOURCE_ID,
          RawContacts.SYNC1,
          RawContacts.SYNC3,
          RawContacts.SYNC4,
          RawContacts.DIRTY,
          RawContacts.DELETED,
          RawContacts.STARRED,
          RawContacts.SYNC2,
          RawContacts.RAW_CONTACT_IS_READ_ONLY,
        ),
        null,
        null,
        null,
      ) ?: return emptyList()
    return cursor.use { c ->
      buildList {
        while (c.moveToNext()) {
          add(
            RawRow(
              id = c.getLong(0),
              sourceId = c.textAt(1),
              sync1 = c.textAt(2),
              sync3 = c.textAt(3),
              sync4 = c.textAt(4),
              dirty = c.getInt(5) != 0,
              deleted = c.getInt(6) != 0,
              starred = c.getInt(7) != 0,
              mark = SyncMark.decode(c.textAt(8)),
              readOnly = c.getInt(9) != 0,
            ),
          )
        }
      }
    }
  }

  /** The contact of raw contact [id], as the `contacts.contact` input it holds. */
  fun read(id: Long): JSONObject {
    val json = JSONObject()
    val name = rowsOf(id, StructuredName.CONTENT_ITEM_TYPE, NAME_COLUMNS).firstOrNull()
    NAME_KEYS.forEachIndexed { i, key -> json.setText(key, clipped(name?.get(i), NAME_MAX[i])) }

    val organization = rowsOf(id, Organization.CONTENT_ITEM_TYPE, ORGANIZATION_COLUMNS).firstOrNull()
    val company = clipped(organization?.get(0), COMPANY_MAX)
    json.setText("company", company)
    json.setText("department", clipped(organization?.get(1), COMPANY_MAX))
    json.setText("jobTitle", clipped(organization?.get(2), COMPANY_MAX))

    val phones = typed(id, Phone.CONTENT_ITEM_TYPE, Phone.NUMBER, 40, "number", PHONE_KIND)
    val emails = typed(id, Email.CONTENT_ITEM_TYPE, Email.ADDRESS, 254, "address", EMAIL_KIND)
    val websites = typed(id, Website.CONTENT_ITEM_TYPE, Website.URL, 500, "url", WEBSITE_KIND)
    val relations = typed(id, Relation.CONTENT_ITEM_TYPE, Relation.NAME, 200, "name", RELATION_KIND)
    val addresses = addressesOf(id)

    val events = rowsOf(id, Event.CONTENT_ITEM_TYPE, EVENT_COLUMNS)
    val birthday = events.firstOrNull { it[1]?.toIntOrNull() == Event.TYPE_BIRTHDAY }?.let { ismouDate(it[0]) }
    val dates = events.filter { it[1]?.toIntOrNull() != Event.TYPE_BIRTHDAY }.mapNotNull { dateOf(it) }

    val nickname = rowsOf(id, Nickname.CONTENT_ITEM_TYPE, arrayOf(Nickname.NAME)).firstOrNull()?.get(0)
    val note = rowsOf(id, Note.CONTENT_ITEM_TYPE, arrayOf(Note.NOTE)).firstOrNull()?.get(0)

    // A first name is required: the given name, else the family one, the company, a phone or an email.
    val firstName =
      clipped(name?.get(0), 100)
        ?: clipped(name?.get(2), 100)
        ?: company
        ?: phones.firstOrNull()?.text("number")
        ?: emails.firstOrNull()?.text("address")
        ?: untitled
    json.setText("firstName", firstName)
    json.setText("lastName", clipped(name?.get(2), 100) ?: "")
    json.setText("nickname", clipped(nickname, NICKNAME_MAX))
    json.setText("note", clipped(note, NOTE_MAX))
    json.setText("birthday", birthday)
    json.put("phones", JSONArray(phones))
    json.put("emails", JSONArray(emails))
    json.put("websites", JSONArray(websites))
    json.put("relations", JSONArray(relations))
    json.put("addresses", JSONArray(addresses))
    json.put("dates", JSONArray(dates))
    return json
  }

  private fun typed(rawId: Long, mime: String, column: String, max: Int, key: String, kind: Kind): List<JSONObject> =
    rowsOf(rawId, mime, arrayOf(column, *TYPED_COLUMNS)).mapNotNull { r ->
      val value = clipped(r[0], max) ?: return@mapNotNull null
      val type = kind.toIsmou(r[1]?.toIntOrNull())
      JSONObject().put(key, value).put("type", type).setText("label", labelFor(type, r[2]))
    }

  private fun addressesOf(rawId: Long): List<JSONObject> =
    rowsOf(rawId, StructuredPostal.CONTENT_ITEM_TYPE, arrayOf(*ADDRESS_COLUMNS, *TYPED_COLUMNS)).mapNotNull { r ->
      if (r.take(ADDRESS_COLUMNS.size).all { it == null }) return@mapNotNull null
      val type = ADDRESS_KIND.toIsmou(r[ADDRESS_COLUMNS.size]?.toIntOrNull())
      val json = JSONObject()
      ADDRESS_KEYS.forEachIndexed { i, key -> json.setText(key, clipped(r[i], 200)) }
      json.put("type", type).setText("label", labelFor(type, r[ADDRESS_COLUMNS.size + 1]))
    }

  private fun dateOf(r: Array<String?>): JSONObject? {
    val date = ismouDate(r[0]) ?: return null
    val type = EVENT_KIND.toIsmou(r[1]?.toIntOrNull())
    return JSONObject().put("date", date).put("type", type).setText("label", labelFor(type, r[2]))
  }

  // Writing --------------------------------------------------------------------------------

  /** A new raw contact at the account, holding [json]; returns its id. */
  fun insert(json: JSONObject, sourceId: String, sync1: String?, favorite: Boolean, writable: Boolean): Long {
    val ops = ArrayList<ContentProviderOperation>()
    ops.add(
      ContentProviderOperation.newInsert(syncUri(RawContacts.CONTENT_URI))
        .withValue(RawContacts.ACCOUNT_NAME, account.name)
        .withValue(RawContacts.ACCOUNT_TYPE, account.type)
        .withValue(RawContacts.SOURCE_ID, sourceId)
        .withValue(RawContacts.SYNC1, sync1)
        .withValue(RawContacts.STARRED, if (favorite) 1 else 0)
        .withValue(RawContacts.RAW_CONTACT_IS_READ_ONLY, if (writable) 0 else 1)
        .build(),
    )
    dataOps(ops, null, json, writable)
    val results = provider.applyBatch(ops)
    return ContentUris.parseId(requireNotNull(results[0].uri) { "The provider gave no contact." })
  }

  /** Replaces the data of raw contact [id] with [json], its photo kept, and its sync state. */
  fun replace(id: Long, json: JSONObject, sourceId: String, sync1: String?, favorite: Boolean, writable: Boolean) {
    val ops = ArrayList<ContentProviderOperation>()
    ops.add(
      ContentProviderOperation.newUpdate(syncUri(RawContacts.CONTENT_URI))
        .withSelection("${RawContacts._ID} = ?", arrayOf(id.toString()))
        .withValue(RawContacts.SOURCE_ID, sourceId)
        .withValue(RawContacts.SYNC1, sync1)
        .withValue(RawContacts.STARRED, if (favorite) 1 else 0)
        .withValue(RawContacts.RAW_CONTACT_IS_READ_ONLY, if (writable) 0 else 1)
        .withValue(RawContacts.DIRTY, 0)
        .build(),
    )
    dataOps(ops, id, json, writable)
    provider.applyBatch(ops)
  }

  /** Raw contact [id] is the version [entity] of the core: its state is kept, and it is not changed. */
  fun markSynced(id: Long, entity: Entity) {
    update(
      id,
      ContentValues().apply {
        put(RawContacts.SOURCE_ID, entity.ref.key())
        put(RawContacts.SYNC1, entity.updatedAt)
        put(RawContacts.DIRTY, 0)
        put(RawContacts.DELETED, 0)
      },
    )
  }

  fun keepMark(id: Long, mark: SyncMark) {
    update(id, ContentValues().apply { put(RawContacts.SYNC2, mark.encode()) })
  }

  fun setStarred(id: Long, starred: Boolean) {
    update(id, ContentValues().apply { put(RawContacts.STARRED, if (starred) 1 else 0) })
  }

  fun markClean(id: Long) {
    update(id, ContentValues().apply { put(RawContacts.DIRTY, 0) })
  }

  /** The hash of the data raw contact [id] holds, to tell a change of it from any other. */
  fun dataHash(id: Long): String = sha256Hex(read(id).toString().toByteArray())

  /** Raw contact [id] holds a change the core refused: undone, so the next sync takes the core's version again. */
  fun forget(id: Long) {
    update(
      id,
      ContentValues().apply {
        put(RawContacts.SYNC1, "")
        put(RawContacts.DIRTY, 0)
        put(RawContacts.DELETED, 0)
      },
    )
  }

  // Photos ---------------------------------------------------------------------------------

  /** The photo of raw contact [id] as the phone shows it (its display photo, else its thumbnail); `null` without one. */
  fun photoBytes(id: Long): ByteArray? {
    val cursor =
      provider.query(
        syncUri(Data.CONTENT_URI),
        arrayOf(Photo.PHOTO_FILE_ID, Photo.PHOTO),
        "${Data.RAW_CONTACT_ID} = ? AND ${Data.MIMETYPE} = ?",
        arrayOf(id.toString(), Photo.CONTENT_ITEM_TYPE),
        null,
      ) ?: return null
    val (fileId, thumbnail) =
      cursor.use { c -> if (c.moveToFirst()) (if (c.isNull(0)) null else c.getLong(0)) to c.getBlob(1) else null to null }
    if (fileId != null) {
      val full =
        runCatching {
          provider.openAssetFile(ContentUris.withAppendedId(ContactsContract.DisplayPhoto.CONTENT_URI, fileId), "r")?.use { asset ->
            asset.createInputStream().use { it.readBytes() }
          }
        }.getOrNull()
      if (full != null && full.isNotEmpty()) return full
    }
    return thumbnail?.takeIf { it.isNotEmpty() }
  }

  /**
   * Puts [photo] on raw contact [id] in place of its own, and remembers it came from the core as
   * [fileId]. The phone makes its thumbnail and display photo from it; the hash kept is the one of
   * what the phone then shows, which is what a later change is compared with.
   */
  fun setPhoto(id: Long, photo: ByteArray, fileId: String) {
    val ops = ArrayList<ContentProviderOperation>()
    ops.add(deletePhotoOp(id))
    ops.add(
      ContentProviderOperation.newInsert(syncUri(Data.CONTENT_URI))
        .withValue(Data.RAW_CONTACT_ID, id)
        .withValue(Data.MIMETYPE, Photo.CONTENT_ITEM_TYPE)
        .withValue(Photo.PHOTO, photo)
        .withValue(Data.IS_SUPER_PRIMARY, 1)
        .build(),
    )
    provider.applyBatch(ops)
    markPhoto(id, fileId, photoBytes(id)?.let(::sha256Hex))
  }

  /** Takes the photo off raw contact [id], and forgets it was the core's. */
  fun clearPhoto(id: Long) {
    provider.applyBatch(arrayListOf(deletePhotoOp(id)))
    markPhoto(id, null, null)
  }

  /** Raw contact [id] holds the photo [fileId] of the core, whose hash is [hash]: neither changes it. */
  fun markPhoto(id: Long, fileId: String?, hash: String?) {
    update(
      id,
      ContentValues().apply {
        put(RawContacts.SYNC3, fileId ?: "")
        put(RawContacts.SYNC4, hash ?: "")
      },
    )
  }

  /** Raw contact [id] is the version [updatedAt] of the core, after its photo changed there. */
  fun markVersion(id: Long, updatedAt: String?) {
    update(id, ContentValues().apply { put(RawContacts.SYNC1, updatedAt) })
  }

  private fun deletePhotoOp(id: Long): ContentProviderOperation =
    ContentProviderOperation.newDelete(syncUri(Data.CONTENT_URI))
      .withSelection("${Data.RAW_CONTACT_ID} = ? AND ${Data.MIMETYPE} = ?", arrayOf(id.toString(), Photo.CONTENT_ITEM_TYPE))
      .build()

  fun remove(id: Long) {
    provider.delete(syncUri(RawContacts.CONTENT_URI), "${RawContacts._ID} = ?", arrayOf(id.toString()))
  }

  /** Takes off the phone every contact with nothing left to send. */
  fun removeUnchanged() {
    for (row in rows()) if (!row.dirty && !row.deleted) remove(row.id)
  }

  private fun update(id: Long, values: ContentValues) {
    provider.update(syncUri(RawContacts.CONTENT_URI), values, "${RawContacts._ID} = ?", arrayOf(id.toString()))
  }

  /**
   * The operations writing [json] as the data of raw contact [id] (a new one, first in [ops], when
   * null). Its data is replaced, but its photo and groups stay: the device's own.
   */
  private fun dataOps(ops: ArrayList<ContentProviderOperation>, id: Long?, json: JSONObject, writable: Boolean) {
    if (id != null) {
      ops.add(
        ContentProviderOperation.newDelete(syncUri(Data.CONTENT_URI))
          .withSelection(
            "${Data.RAW_CONTACT_ID} = ? AND ${Data.MIMETYPE} NOT IN (?, ?)",
            arrayOf(id.toString(), Photo.CONTENT_ITEM_TYPE, GroupMembership.CONTENT_ITEM_TYPE),
          )
          .build(),
      )
    }

    fun add(values: ContentValues?) {
      if (values == null) return
      if (!writable) values.put(Data.IS_READ_ONLY, 1)
      val operation = ContentProviderOperation.newInsert(syncUri(Data.CONTENT_URI)).withValues(values)
      ops.add(
        (if (id == null) operation.withValueBackReference(Data.RAW_CONTACT_ID, 0) else operation.withValue(Data.RAW_CONTACT_ID, id))
          .build(),
      )
    }

    fun writeTyped(mime: String, column: String, value: String?, kind: Kind, type: String, label: String?) {
      if (value == null) return
      add(valuesOf(mime, listOf(column to value, TYPE_COLUMN to kind.toDevice(type), LABEL_COLUMN to labelFor(type, label))))
    }

    val names = NAME_KEYS.mapIndexed { i, key -> NAME_COLUMNS[i] to json.text(key) }
    add(valuesOf(StructuredName.CONTENT_ITEM_TYPE, names))
    add(valuesOf(Nickname.CONTENT_ITEM_TYPE, listOf(Nickname.NAME to clipped(json.text("nickname"), NICKNAME_MAX))))
    add(valuesOf(Note.CONTENT_ITEM_TYPE, listOf(Note.NOTE to clipped(json.text("note"), NOTE_MAX))))

    if (listOf("company", "department", "jobTitle").any { json.text(it) != null }) {
      add(
        valuesOf(
          Organization.CONTENT_ITEM_TYPE,
          listOf(
            Organization.COMPANY to clipped(json.text("company"), COMPANY_MAX),
            Organization.DEPARTMENT to clipped(json.text("department"), COMPANY_MAX),
            Organization.TITLE to clipped(json.text("jobTitle"), COMPANY_MAX),
            TYPE_COLUMN to Organization.TYPE_WORK,
          ),
        ),
      )
    }

    for (phone in json.list("phones").take(LIST_MAX)) {
      writeTyped(Phone.CONTENT_ITEM_TYPE, Phone.NUMBER, clipped(phone.text("number"), 40), PHONE_KIND, phone.text("type") ?: "other", phone.text("label"))
    }
    for (email in json.list("emails").take(LIST_MAX)) {
      writeTyped(Email.CONTENT_ITEM_TYPE, Email.ADDRESS, clipped(email.text("address"), 254), EMAIL_KIND, email.text("type") ?: "other", email.text("label"))
    }
    for (website in json.list("websites").take(LIST_MAX)) {
      writeTyped(Website.CONTENT_ITEM_TYPE, Website.URL, clipped(website.text("url"), 500), WEBSITE_KIND, website.text("type") ?: "other", website.text("label"))
    }
    for (relation in json.list("relations").take(LIST_MAX)) {
      writeTyped(Relation.CONTENT_ITEM_TYPE, Relation.NAME, clipped(relation.text("name"), 200), RELATION_KIND, relation.text("type") ?: "custom", relation.text("label"))
    }
    for (address in json.list("addresses").take(LIST_MAX)) {
      val parts = ADDRESS_KEYS.map { address.text(it) }
      if (parts.all { it == null }) continue
      val type = address.text("type") ?: "other"
      val values: List<Pair<String, Any?>> =
        ADDRESS_COLUMNS.zip(parts) + listOf(TYPE_COLUMN to ADDRESS_KIND.toDevice(type), LABEL_COLUMN to labelFor(type, address.text("label")))
      add(valuesOf(StructuredPostal.CONTENT_ITEM_TYPE, values))
    }

    // The birthday, then the other dates: an event each.
    json.text("birthday")?.let { birthday ->
      add(valuesOf(Event.CONTENT_ITEM_TYPE, listOf(Event.START_DATE to deviceDate(birthday), TYPE_COLUMN to Event.TYPE_BIRTHDAY)))
    }
    for (date in json.list("dates").take(LIST_MAX)) {
      val value = date.text("date") ?: continue
      val type = date.text("type") ?: "other"
      add(
        valuesOf(
          Event.CONTENT_ITEM_TYPE,
          listOf(Event.START_DATE to deviceDate(value), TYPE_COLUMN to EVENT_KIND.toDevice(type), LABEL_COLUMN to labelFor(type, date.text("label"))),
        ),
      )
    }
  }

  /** The values of a data row of [mime]: the pairs with a value, the type of the row. Null when none has one. */
  private fun valuesOf(mime: String, pairs: List<Pair<String, Any?>>): ContentValues? {
    val values = ContentValues()
    for ((column, value) in pairs) {
      when (value) {
        null -> Unit
        is Int -> values.put(column, value)
        else -> values.put(column, value.toString())
      }
    }
    if (values.size() == 0) return null
    values.put(Data.MIMETYPE, mime)
    return values
  }

  // Queries --------------------------------------------------------------------------------

  /** The rows of [mime] of raw contact [rawId], each as the values of [columns]. */
  private fun rowsOf(rawId: Long, mime: String, columns: Array<String>): List<Array<String?>> {
    val cursor =
      provider.query(
        syncUri(Data.CONTENT_URI),
        columns,
        "${Data.RAW_CONTACT_ID} = ? AND ${Data.MIMETYPE} = ?",
        arrayOf(rawId.toString(), mime),
        null,
      ) ?: return emptyList()
    return cursor.use { c ->
      buildList {
        while (c.moveToNext()) add(Array(columns.size) { c.textAt(it) })
      }
    }
  }

  /** The URI of [uri] for the sync of the account: its own writes, and its raw contacts only. */
  private fun syncUri(uri: Uri): Uri =
    uri.buildUpon()
      .appendQueryParameter(ContactsContract.CALLER_IS_SYNCADAPTER, "true")
      .appendQueryParameter(RawContacts.ACCOUNT_NAME, account.name)
      .appendQueryParameter(RawContacts.ACCOUNT_TYPE, account.type)
      .build()
}

/** A column's text, `null` when empty or null. */
private fun Cursor.textAt(index: Int): String? = if (isNull(index)) null else getString(index)?.ifEmpty { null }
