package net.ismou.contacts.sync

import android.content.ContentValues
import android.provider.ContactsContract.CommonDataKinds.Email
import android.provider.ContactsContract.CommonDataKinds.Event
import android.provider.ContactsContract.CommonDataKinds.Nickname
import android.provider.ContactsContract.CommonDataKinds.Note
import android.provider.ContactsContract.CommonDataKinds.Organization
import android.provider.ContactsContract.CommonDataKinds.Phone
import android.provider.ContactsContract.CommonDataKinds.Relation
import android.provider.ContactsContract.CommonDataKinds.StructuredName
import android.provider.ContactsContract.CommonDataKinds.StructuredPostal
import android.provider.ContactsContract.CommonDataKinds.Website
import android.provider.ContactsContract.Data
import android.util.Patterns
import net.ismou.core.optStringOrNull
import org.json.JSONArray
import org.json.JSONObject

/**
 * The types of one kind of value, between Android's numbers and the contract's names (Work,
 * Mobile...). Android's types the contract lacks become custom ones, named in English.
 */
internal class TypeMap(
  private val types: Map<String, Int>,
  private val fallback: String,
  private val customNames: Map<Int, String> = emptyMap(),
) {
  /** The contract's type and label of Android's. */
  fun fromAndroid(type: Int, label: String?): Pair<String, String?> {
    if (type == CUSTOM) return "custom" to label?.trim()?.ifEmpty { null }?.take(LABEL_MAX)
    types.entries.firstOrNull { it.value == type }?.let { return it.key to null }
    customNames[type]?.let { return "custom" to it }
    return fallback to null
  }

  /** Android's type and label of the contract's. */
  fun toAndroid(type: String, label: String?): Pair<Int, String?> =
    if (type == "custom") CUSTOM to (label ?: "") else (types[type] ?: types.getValue(fallback)) to null

  companion object {
    /** `TYPE_CUSTOM` of every kind: its words are the label. */
    const val CUSTOM = 0
    const val LABEL_MAX = 60
  }
}

internal val EMAIL_TYPES =
  TypeMap(
    mapOf("home" to Email.TYPE_HOME, "work" to Email.TYPE_WORK, "other" to Email.TYPE_OTHER, "mobile" to Email.TYPE_MOBILE),
    fallback = "other",
  )

internal val PHONE_TYPES =
  TypeMap(
    mapOf(
      "mobile" to Phone.TYPE_MOBILE,
      "home" to Phone.TYPE_HOME,
      "work" to Phone.TYPE_WORK,
      "main" to Phone.TYPE_MAIN,
      "workMobile" to Phone.TYPE_WORK_MOBILE,
      "homeFax" to Phone.TYPE_FAX_HOME,
      "workFax" to Phone.TYPE_FAX_WORK,
      "pager" to Phone.TYPE_PAGER,
      "other" to Phone.TYPE_OTHER,
    ),
    fallback = "other",
    customNames =
      mapOf(
        Phone.TYPE_CALLBACK to "Callback",
        Phone.TYPE_CAR to "Car",
        Phone.TYPE_COMPANY_MAIN to "Company main",
        Phone.TYPE_ISDN to "ISDN",
        Phone.TYPE_OTHER_FAX to "Other fax",
        Phone.TYPE_RADIO to "Radio",
        Phone.TYPE_TELEX to "Telex",
        Phone.TYPE_TTY_TDD to "TTY TDD",
        Phone.TYPE_WORK_PAGER to "Work pager",
        Phone.TYPE_ASSISTANT to "Assistant",
        Phone.TYPE_MMS to "MMS",
      ),
  )

internal val ADDRESS_TYPES =
  TypeMap(
    mapOf("home" to StructuredPostal.TYPE_HOME, "work" to StructuredPostal.TYPE_WORK, "other" to StructuredPostal.TYPE_OTHER),
    fallback = "other",
  )

internal val WEBSITE_TYPES =
  TypeMap(
    mapOf(
      "homepage" to Website.TYPE_HOMEPAGE,
      "blog" to Website.TYPE_BLOG,
      "profile" to Website.TYPE_PROFILE,
      "home" to Website.TYPE_HOME,
      "work" to Website.TYPE_WORK,
      "other" to Website.TYPE_OTHER,
    ),
    fallback = "other",
    customNames = mapOf(Website.TYPE_FTP to "FTP"),
  )

/** The birthday has a field of its own. */
internal val DATE_TYPES =
  TypeMap(mapOf("anniversary" to Event.TYPE_ANNIVERSARY, "other" to Event.TYPE_OTHER), fallback = "other")

internal val RELATION_TYPES =
  TypeMap(
    mapOf(
      "assistant" to Relation.TYPE_ASSISTANT,
      "brother" to Relation.TYPE_BROTHER,
      "child" to Relation.TYPE_CHILD,
      "domesticPartner" to Relation.TYPE_DOMESTIC_PARTNER,
      "father" to Relation.TYPE_FATHER,
      "friend" to Relation.TYPE_FRIEND,
      "manager" to Relation.TYPE_MANAGER,
      "mother" to Relation.TYPE_MOTHER,
      "parent" to Relation.TYPE_PARENT,
      "partner" to Relation.TYPE_PARTNER,
      "referredBy" to Relation.TYPE_REFERRED_BY,
      "relative" to Relation.TYPE_RELATIVE,
      "sister" to Relation.TYPE_SISTER,
      "spouse" to Relation.TYPE_SPOUSE,
    ),
    fallback = "relative",
  )

/** The data rows the sync writes: Ismou's, replaced on each change from Ismou. */
internal val SYNCED_MIMETYPES =
  arrayOf(
    StructuredName.CONTENT_ITEM_TYPE,
    Nickname.CONTENT_ITEM_TYPE,
    Email.CONTENT_ITEM_TYPE,
    Phone.CONTENT_ITEM_TYPE,
    StructuredPostal.CONTENT_ITEM_TYPE,
    Organization.CONTENT_ITEM_TYPE,
    Event.CONTENT_ITEM_TYPE,
    Website.CONTENT_ITEM_TYPE,
    Relation.CONTENT_ITEM_TYPE,
    Note.CONTENT_ITEM_TYPE,
  )

/** The input's single texts: each sent, empty or not. */
private val TEXT_FIELDS =
  listOf(
    "prefix",
    "middleName",
    "suffix",
    "nickname",
    "phoneticFirstName",
    "phoneticMiddleName",
    "phoneticLastName",
    "company",
    "department",
    "jobTitle",
    "birthday",
    "note",
  )

/** The columns of a data row the mapping reads: its type, then `data1` to `data10`. */
internal val DATA_COLUMNS = arrayOf(Data.MIMETYPE) + (1..10).map { "data$it" }

/** At most this many values of each kind (`CONTACT_LIST_MAX`). */
private const val LIST_MAX = 20

/** A birthday without its year, as the Google bridge keeps it (a leap year). */
private const val UNKNOWN_YEAR = "1904"

private val DATE = Regex("""(\d{4})-(\d{2})-(\d{2})""")
private val YEARLESS = Regex("""--(\d{2})-?(\d{2})""")

/** Android's date (`1990-05-17`, `--05-17`, sometimes with a time) as Ismou's. */
fun dateOf(value: String): String? {
  DATE.find(value)?.let { return it.value }
  YEARLESS.find(value)?.let { return "$UNKNOWN_YEAR-${it.groupValues[1]}-${it.groupValues[2]}" }
  return null
}

/** Ismou's date as Android's: without its year when unknown. */
private fun androidDateOf(date: String) =
  if (date.startsWith("$UNKNOWN_YEAR-")) "-" + date.removePrefix(UNKNOWN_YEAR) else date

private fun String?.clean(max: Int): String? = this?.trim()?.ifEmpty { null }?.take(max)

private fun typed(value: JSONObject, map: TypeMap, type: Int, label: String?): JSONObject {
  val (name, words) = map.fromAndroid(type, label)
  return value.put("type", name).put("label", words ?: JSONObject.NULL)
}

/**
 * What the device holds for a raw contact (its data rows, `DATA_COLUMNS`), as the input Ismou
 * takes (`ContactInputSchema`): every list, and version 1's `email` and `phone`, the first of
 * theirs, for a provider still at version 1.
 */
class ContactReader {
  private var given: String? = null
  private var family: String? = null
  private var display: String? = null
  private val input = JSONObject()
  private val emails = JSONArray()
  private val phones = JSONArray()
  private val addresses = JSONArray()
  private val dates = JSONArray()
  private val websites = JSONArray()
  private val relations = JSONArray()

  /** One data row: its type, then `data1` to `data10` (null where empty). */
  fun read(mimetype: String, data: List<String?>) {
    fun at(column: Int) = data[column - 1]?.trim()?.ifEmpty { null }
    fun typeAt(column: Int) = at(column)?.toIntOrNull() ?: TypeMap.CUSTOM
    when (mimetype) {
      StructuredName.CONTENT_ITEM_TYPE -> {
        display = at(1)
        given = at(2)
        family = at(3)
        input.putText("prefix", at(4).clean(40))
        input.putText("middleName", at(5).clean(100))
        input.putText("suffix", at(6).clean(40))
        input.putText("phoneticFirstName", at(7).clean(100))
        input.putText("phoneticMiddleName", at(8).clean(100))
        input.putText("phoneticLastName", at(9).clean(100))
      }
      Nickname.CONTENT_ITEM_TYPE -> if (!input.has("nickname")) input.putText("nickname", at(1).clean(100))
      Email.CONTENT_ITEM_TYPE -> {
        val address = at(1)
        // An address Ismou would refuse stays on the device, rather than refusing the contact.
        if (address != null && address.length <= 254 && Patterns.EMAIL_ADDRESS.matcher(address).matches() && emails.length() < LIST_MAX) {
          emails.put(typed(JSONObject().put("address", address), EMAIL_TYPES, typeAt(2), at(3)))
        }
      }
      Phone.CONTENT_ITEM_TYPE ->
        at(1)?.let {
          if (phones.length() < LIST_MAX) phones.put(typed(JSONObject().put("number", it.take(40)), PHONE_TYPES, typeAt(2), at(3)))
        }
      StructuredPostal.CONTENT_ITEM_TYPE -> {
        val parts = (4..10).map { at(it) }
        // An address typed in one line (no part of it known): its street.
        val street = parts[0] ?: if (parts.all { it == null }) at(1) else null
        if ((street != null || parts.any { it != null }) && addresses.length() < LIST_MAX) {
          addresses.put(
            typed(
              JSONObject()
                .put("street", street.clean(200) ?: JSONObject.NULL)
                .put("poBox", parts[1].clean(40) ?: JSONObject.NULL)
                .put("neighborhood", parts[2].clean(100) ?: JSONObject.NULL)
                .put("city", parts[3].clean(100) ?: JSONObject.NULL)
                .put("region", parts[4].clean(100) ?: JSONObject.NULL)
                .put("postalCode", parts[5].clean(20) ?: JSONObject.NULL)
                .put("country", parts[6].clean(100) ?: JSONObject.NULL),
              ADDRESS_TYPES,
              typeAt(2),
              at(3),
            ),
          )
        }
      }
      Organization.CONTENT_ITEM_TYPE ->
        if (!input.has("company")) {
          input.putText("company", at(1).clean(120))
          input.putText("jobTitle", at(4).clean(120))
          input.putText("department", at(5).clean(120))
        }
      Event.CONTENT_ITEM_TYPE -> {
        val date = at(1)?.let(::dateOf) ?: return
        if (typeAt(2) == Event.TYPE_BIRTHDAY) {
          if (!input.has("birthday")) input.put("birthday", date)
        } else if (dates.length() < LIST_MAX) {
          dates.put(typed(JSONObject().put("date", date), DATE_TYPES, typeAt(2), at(3)))
        }
      }
      Website.CONTENT_ITEM_TYPE ->
        at(1)?.let {
          if (websites.length() < LIST_MAX) websites.put(typed(JSONObject().put("url", it.take(500)), WEBSITE_TYPES, typeAt(2), at(3)))
        }
      Relation.CONTENT_ITEM_TYPE ->
        at(1)?.let {
          if (relations.length() < LIST_MAX) relations.put(typed(JSONObject().put("name", it.take(200)), RELATION_TYPES, typeAt(2), at(3)))
        }
      Note.CONTENT_ITEM_TYPE -> if (!input.has("note")) input.putText("note", at(1).clean(5000))
    }
  }

  /** A text, `null` written out: left out, Ismou would keep what it has. */
  private fun JSONObject.putText(name: String, value: String?): JSONObject = put(name, value ?: JSONObject.NULL)

  /** The input, once every row is read; `favorite`: the raw contact is starred. */
  fun input(favorite: Boolean): JSONObject {
    // Every field, those without a row emptied.
    for (name in TEXT_FIELDS) if (!input.has(name)) input.put(name, JSONObject.NULL)
    val firstEmail = emails.optJSONObject(0)?.optString("address")
    val firstPhone = phones.optJSONObject(0)?.optString("number")
    val first = given ?: (if (family == null) display else null) ?: family ?: firstEmail ?: firstPhone ?: "?"
    return input
      .put("firstName", first.take(100))
      .put("lastName", (if (given != null) family else null).orEmpty().take(100))
      .put("emails", emails)
      .put("email", firstEmail ?: JSONObject.NULL)
      .put("phones", phones)
      .put("phone", firstPhone ?: JSONObject.NULL)
      .put("addresses", addresses)
      .put("dates", dates)
      .put("websites", websites)
      .put("relations", relations)
      .put("favorite", favorite)
  }
}

private fun JSONObject.text(name: String): String? = optStringOrNull(name)

private inline fun JSONObject.eachOf(name: String, action: (JSONObject) -> Unit) {
  val list = optJSONArray(name) ?: return
  for (index in 0 until list.length()) list.optJSONObject(index)?.let(action)
}

private fun ContentValues.typed(map: TypeMap, value: JSONObject, typeColumn: String, labelColumn: String) {
  val (type, label) = map.toAndroid(value.optString("type"), value.text("label"))
  put(typeColumn, type)
  if (label != null) put(labelColumn, label)
}

/**
 * The data rows of an Ismou contact (`ContactSchema`), its photo aside. A provider still at
 * version 1 serves no lists: its `email` and `phone` stand in.
 */
fun dataRowsOf(contact: JSONObject): List<ContentValues> =
  buildList {
    fun row(mimetype: String, fill: ContentValues.() -> Unit) = add(ContentValues().apply { put(Data.MIMETYPE, mimetype); fill() })

    row(StructuredName.CONTENT_ITEM_TYPE) {
      put(StructuredName.PREFIX, contact.text("prefix"))
      put(StructuredName.GIVEN_NAME, contact.optString("firstName"))
      put(StructuredName.MIDDLE_NAME, contact.text("middleName"))
      put(StructuredName.FAMILY_NAME, contact.text("lastName"))
      put(StructuredName.SUFFIX, contact.text("suffix"))
      put(StructuredName.PHONETIC_GIVEN_NAME, contact.text("phoneticFirstName"))
      put(StructuredName.PHONETIC_MIDDLE_NAME, contact.text("phoneticMiddleName"))
      put(StructuredName.PHONETIC_FAMILY_NAME, contact.text("phoneticLastName"))
    }
    contact.text("nickname")?.let { row(Nickname.CONTENT_ITEM_TYPE) { put(Nickname.NAME, it) } }
    if (contact.has("emails")) {
      contact.eachOf("emails") { email ->
        row(Email.CONTENT_ITEM_TYPE) {
          put(Email.ADDRESS, email.optString("address"))
          typed(EMAIL_TYPES, email, Email.TYPE, Email.LABEL)
        }
      }
    } else {
      contact.text("email")?.let { row(Email.CONTENT_ITEM_TYPE) { put(Email.ADDRESS, it); put(Email.TYPE, Email.TYPE_OTHER) } }
    }
    if (contact.has("phones")) {
      contact.eachOf("phones") { phone ->
        row(Phone.CONTENT_ITEM_TYPE) {
          put(Phone.NUMBER, phone.optString("number"))
          typed(PHONE_TYPES, phone, Phone.TYPE, Phone.LABEL)
        }
      }
    } else {
      contact.text("phone")?.let { row(Phone.CONTENT_ITEM_TYPE) { put(Phone.NUMBER, it); put(Phone.TYPE, Phone.TYPE_MOBILE) } }
    }
    contact.eachOf("addresses") { address ->
      row(StructuredPostal.CONTENT_ITEM_TYPE) {
        put(StructuredPostal.STREET, address.text("street"))
        put(StructuredPostal.POBOX, address.text("poBox"))
        put(StructuredPostal.NEIGHBORHOOD, address.text("neighborhood"))
        put(StructuredPostal.CITY, address.text("city"))
        put(StructuredPostal.REGION, address.text("region"))
        put(StructuredPostal.POSTCODE, address.text("postalCode"))
        put(StructuredPostal.COUNTRY, address.text("country"))
        typed(ADDRESS_TYPES, address, StructuredPostal.TYPE, StructuredPostal.LABEL)
      }
    }
    val company = contact.text("company")
    val jobTitle = contact.text("jobTitle")
    val department = contact.text("department")
    if (company != null || jobTitle != null || department != null) {
      row(Organization.CONTENT_ITEM_TYPE) {
        put(Organization.COMPANY, company)
        put(Organization.TITLE, jobTitle)
        put(Organization.DEPARTMENT, department)
        put(Organization.TYPE, Organization.TYPE_WORK)
      }
    }
    contact.text("birthday")?.let {
      row(Event.CONTENT_ITEM_TYPE) {
        put(Event.START_DATE, androidDateOf(it))
        put(Event.TYPE, Event.TYPE_BIRTHDAY)
      }
    }
    contact.eachOf("dates") { date ->
      row(Event.CONTENT_ITEM_TYPE) {
        put(Event.START_DATE, androidDateOf(date.optString("date")))
        typed(DATE_TYPES, date, Event.TYPE, Event.LABEL)
      }
    }
    contact.eachOf("websites") { website ->
      row(Website.CONTENT_ITEM_TYPE) {
        put(Website.URL, website.optString("url"))
        typed(WEBSITE_TYPES, website, Website.TYPE, Website.LABEL)
      }
    }
    contact.eachOf("relations") { relation ->
      row(Relation.CONTENT_ITEM_TYPE) {
        put(Relation.NAME, relation.optString("name"))
        typed(RELATION_TYPES, relation, Relation.TYPE, Relation.LABEL)
      }
    }
    contact.text("note")?.let { row(Note.CONTENT_ITEM_TYPE) { put(Note.NOTE, it) } }
  }
