package net.ismou.contacts.sync

import android.accounts.Account
import android.content.ContentProviderClient
import android.content.ContentProviderOperation
import android.content.ContentUris
import android.content.ContentValues
import android.content.SyncResult
import android.net.Uri
import android.provider.ContactsContract
import android.provider.ContactsContract.CommonDataKinds.Email
import android.provider.ContactsContract.CommonDataKinds.Event
import android.provider.ContactsContract.CommonDataKinds.Organization
import android.provider.ContactsContract.CommonDataKinds.Phone
import android.provider.ContactsContract.CommonDataKinds.StructuredName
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
import net.ismou.core.optStringOrNull
import org.json.JSONObject

/** The fields of an Ismou contact (`ContactInputSchema`), as Android's data rows hold them. */
data class ContactFields(
  val firstName: String,
  val lastName: String,
  val email: String?,
  val phone: String?,
  val company: String?,
  /** `YYYY-MM-DD`, the year 1904 when unknown. */
  val birthday: String?,
) {
  fun toJson(): JSONObject =
    JSONObject().apply {
      put("firstName", firstName)
      put("lastName", lastName)
      put("email", email ?: JSONObject.NULL)
      put("phone", phone ?: JSONObject.NULL)
      put("company", company ?: JSONObject.NULL)
      put("birthday", birthday ?: JSONObject.NULL)
    }

  companion object {
    fun of(data: JSONObject) =
      ContactFields(
        firstName = data.optString("firstName"),
        lastName = data.optString("lastName"),
        email = data.optStringOrNull("email"),
        phone = data.optStringOrNull("phone"),
        company = data.optStringOrNull("company"),
        birthday = data.optStringOrNull("birthday"),
      )
  }
}

/** A raw contact Android's contacts changed, to send to Ismou. */
private data class ChangedContact(
  val id: Long,
  val sourceId: String?,
  val deleted: Boolean,
  val via: EntityPointer?,
)

/**
 * Syncs the Ismou contacts of [account] with Android's contacts provider: changes made on the
 * device go up, then contacts come down. One raw contact per Ismou contact; its name, first email,
 * first phone, company and birthday are Ismou's, anything else stays on the device.
 *
 * Columns the sync keeps on raw contacts: `SOURCE_ID` the contact's key, `SYNC1` its Ismou
 * version (`updatedAt`), `SYNC2` the share (`via`).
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
          arrayOf(RawContacts._ID, RawContacts.SOURCE_ID, RawContacts.DELETED, RawContacts.SYNC2),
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
            )
          }.toList()
        }.orEmpty()
    for (contact in changed) {
      val fields = if (contact.deleted) null else fieldsOf(contact.id)
      try {
        push(contact, fields, providers)
        result.stats.numUpdates++
      } catch (refused: CoreException) {
        if (!refused.isRefusal) throw refused
        Log.i(TAG, "Ismou refused ${contact.id}: ${refused.status} ${refused.message}")
        revert(contact)
        notifier.notSaved(fields?.let { "${it.firstName} ${it.lastName}".trim() }, unsupported = false)
      }
    }
  }

  private suspend fun push(contact: ChangedContact, fields: ContactFields?, providers: List<ProviderSummary>) {
    val ref = contact.sourceId?.let { EntityRef.fromKey(CONTACT_TYPE, it) }
    if (contact.deleted || fields == null) {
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
        api.create(CONTACT_TYPE, target.id, fields.toJson())
      } else {
        api.update(ref, fields.toJson(), contact.via)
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
  private fun fieldsOf(rawContactId: Long): ContactFields {
    var given: String? = null
    var family: String? = null
    var display: String? = null
    var email: String? = null
    var phone: String? = null
    var company: String? = null
    var birthday: String? = null
    provider
      .query(
        dataUri,
        arrayOf(Data.MIMETYPE, Data.DATA1, Data.DATA2, Data.DATA3, Data.IS_PRIMARY),
        "${Data.RAW_CONTACT_ID}=?",
        arrayOf(rawContactId.toString()),
        "${Data.IS_PRIMARY} DESC, ${Data._ID}",
      )?.use {
        while (it.moveToNext()) {
          val value = if (it.isNull(1)) null else it.getString(1)?.trim()?.ifEmpty { null }
          when (it.getString(0)) {
            StructuredName.CONTENT_ITEM_TYPE -> {
              display = value
              given = it.getString(2)?.trim()?.ifEmpty { null }
              family = it.getString(3)?.trim()?.ifEmpty { null }
            }
            Email.CONTENT_ITEM_TYPE -> if (email == null) email = value
            Phone.CONTENT_ITEM_TYPE -> if (phone == null) phone = value
            Organization.CONTENT_ITEM_TYPE -> if (company == null) company = value
            Event.CONTENT_ITEM_TYPE ->
              if (birthday == null && it.getInt(2) == Event.TYPE_BIRTHDAY) birthday = value?.let(::birthdayOf)
          }
        }
      }
    val first = given ?: (if (family == null) display else null) ?: family ?: email ?: phone ?: "?"
    return ContactFields(
      firstName = first.take(100),
      lastName = (if (given != null) family else null).orEmpty().take(100),
      email = email?.take(254),
      phone = phone?.take(40),
      company = company?.take(120),
      birthday = birthday,
    )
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
    for ((key, entity) in remote) {
      val local = locals.remove(key)
      if (local != null && (local.dirty || local.version == entity.updatedAt)) continue
      val fields = ContactFields.of(entity.data)
      if (local != null) {
        result.stats.numUpdates++
        operations += ContentProviderOperation.newUpdate(ContentUris.withAppendedId(rawContactsUri, local.id)).withValues(versionOf(entity)).build()
        operations +=
          ContentProviderOperation
            .newDelete(dataUri)
            .withSelection(
              "${Data.RAW_CONTACT_ID}=? AND ${Data.MIMETYPE} IN (?,?,?,?,?)",
              arrayOf(local.id.toString(), *SYNCED_MIMETYPES),
            ).build()
        dataRows(fields).forEach { operations += ContentProviderOperation.newInsert(dataUri).withValues(it).withValue(Data.RAW_CONTACT_ID, local.id).build() }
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
        dataRows(fields).forEach {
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
    return remote.size
  }

  private fun versionOf(entity: Entity) =
    ContentValues().apply {
      put(RawContacts.SYNC1, entity.updatedAt)
      put(RawContacts.SYNC2, entity.via?.toString())
      put(RawContacts.DIRTY, 0)
    }

  private fun dataRows(fields: ContactFields): List<ContentValues> =
    buildList {
      add(
        ContentValues().apply {
          put(Data.MIMETYPE, StructuredName.CONTENT_ITEM_TYPE)
          put(StructuredName.GIVEN_NAME, fields.firstName)
          put(StructuredName.FAMILY_NAME, fields.lastName.ifEmpty { null })
        },
      )
      fields.email?.let {
        add(
          ContentValues().apply {
            put(Data.MIMETYPE, Email.CONTENT_ITEM_TYPE)
            put(Email.ADDRESS, it)
            put(Email.TYPE, Email.TYPE_OTHER)
          },
        )
      }
      fields.phone?.let {
        add(
          ContentValues().apply {
            put(Data.MIMETYPE, Phone.CONTENT_ITEM_TYPE)
            put(Phone.NUMBER, it)
            put(Phone.TYPE, Phone.TYPE_MOBILE)
          },
        )
      }
      fields.company?.let {
        add(
          ContentValues().apply {
            put(Data.MIMETYPE, Organization.CONTENT_ITEM_TYPE)
            put(Organization.COMPANY, it)
            put(Organization.TYPE, Organization.TYPE_WORK)
          },
        )
      }
      fields.birthday?.let {
        add(
          ContentValues().apply {
            put(Data.MIMETYPE, Event.CONTENT_ITEM_TYPE)
            put(Event.START_DATE, if (it.startsWith("$UNKNOWN_YEAR-")) "-" + it.removePrefix(UNKNOWN_YEAR) else it)
            put(Event.TYPE, Event.TYPE_BIRTHDAY)
          },
        )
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

    /** A birthday without its year, as the Google bridge keeps it (a leap year). */
    private const val UNKNOWN_YEAR = "1904"

    private val SYNCED_MIMETYPES =
      arrayOf(
        StructuredName.CONTENT_ITEM_TYPE,
        Email.CONTENT_ITEM_TYPE,
        Phone.CONTENT_ITEM_TYPE,
        Organization.CONTENT_ITEM_TYPE,
        Event.CONTENT_ITEM_TYPE,
      )

    private val DATE = Regex("""(\d{4})-(\d{2})-(\d{2})""")
    private val YEARLESS = Regex("""--(\d{2})-?(\d{2})""")

    /** Android's birthday (`1990-05-17`, `--05-17`, sometimes with a time) as Ismou's. */
    fun birthdayOf(value: String): String? {
      DATE.find(value)?.let { return it.value }
      YEARLESS.find(value)?.let { return "$UNKNOWN_YEAR-${it.groupValues[1]}-${it.groupValues[2]}" }
      return null
    }

    private fun pointerOf(value: String): EntityPointer? =
      value.split(":", limit = 2).takeIf { it.size == 2 }?.let { EntityPointer(it[0], it[1]) }
  }
}
