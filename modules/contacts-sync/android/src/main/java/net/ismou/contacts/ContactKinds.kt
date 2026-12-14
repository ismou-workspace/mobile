package net.ismou.contacts

import android.provider.ContactsContract.CommonDataKinds.Email
import android.provider.ContactsContract.CommonDataKinds.Event
import android.provider.ContactsContract.CommonDataKinds.Phone
import android.provider.ContactsContract.CommonDataKinds.Relation
import android.provider.ContactsContract.CommonDataKinds.StructuredPostal
import android.provider.ContactsContract.CommonDataKinds.Website
import org.json.JSONObject

/**
 * A type of a value, as `contacts.contact` names it (`CONTACT_*_TYPES` in its contracts) and as
 * Android's constant. A name with no constant is stored as [fallback]; a constant with no name
 * reads as [fallback] too.
 */
internal class Kind(private val constants: Map<String, Int>, private val fallback: String) {
  fun toDevice(name: String?): Int = constants[name] ?: constants.getValue(fallback)

  fun toIsmou(constant: Int?): String = constants.entries.firstOrNull { it.value == constant }?.key ?: fallback
}

internal val PHONE_KIND =
  Kind(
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
      "custom" to Phone.TYPE_CUSTOM,
    ),
    fallback = "other",
  )

internal val EMAIL_KIND =
  Kind(
    mapOf(
      "home" to Email.TYPE_HOME,
      "work" to Email.TYPE_WORK,
      "mobile" to Email.TYPE_MOBILE,
      "other" to Email.TYPE_OTHER,
      "custom" to Email.TYPE_CUSTOM,
    ),
    fallback = "other",
  )

internal val ADDRESS_KIND =
  Kind(
    mapOf(
      "home" to StructuredPostal.TYPE_HOME,
      "work" to StructuredPostal.TYPE_WORK,
      "other" to StructuredPostal.TYPE_OTHER,
      "custom" to StructuredPostal.TYPE_CUSTOM,
    ),
    fallback = "other",
  )

internal val WEBSITE_KIND =
  Kind(
    mapOf(
      "homepage" to Website.TYPE_HOMEPAGE,
      "blog" to Website.TYPE_BLOG,
      "profile" to Website.TYPE_PROFILE,
      "home" to Website.TYPE_HOME,
      "work" to Website.TYPE_WORK,
      "other" to Website.TYPE_OTHER,
      "custom" to Website.TYPE_CUSTOM,
    ),
    fallback = "other",
  )

/** The birthday is a field of its own: these are the other dates. */
internal val EVENT_KIND =
  Kind(
    mapOf(
      "anniversary" to Event.TYPE_ANNIVERSARY,
      "other" to Event.TYPE_OTHER,
      "custom" to Event.TYPE_CUSTOM,
    ),
    fallback = "other",
  )

internal val RELATION_KIND =
  Kind(
    mapOf(
      "spouse" to Relation.TYPE_SPOUSE,
      "partner" to Relation.TYPE_PARTNER,
      "domesticPartner" to Relation.TYPE_DOMESTIC_PARTNER,
      "child" to Relation.TYPE_CHILD,
      "parent" to Relation.TYPE_PARENT,
      "mother" to Relation.TYPE_MOTHER,
      "father" to Relation.TYPE_FATHER,
      "brother" to Relation.TYPE_BROTHER,
      "sister" to Relation.TYPE_SISTER,
      "relative" to Relation.TYPE_RELATIVE,
      "friend" to Relation.TYPE_FRIEND,
      "manager" to Relation.TYPE_MANAGER,
      "assistant" to Relation.TYPE_ASSISTANT,
      "referredBy" to Relation.TYPE_REFERRED_BY,
      "custom" to Relation.TYPE_CUSTOM,
    ),
    fallback = "custom",
  )

/**
 * A date without its year is `--MM-DD`, on the device and in `contacts.contact` alike. Google and
 * Apple keep such a date as the year 1604: it is read as having no year, and written back so.
 */
private const val NO_YEAR = "1604"
private val FULL_DATE = Regex("""\d{4}-\d{2}-\d{2}""")
private val YEARLESS_DATE = Regex("""--\d{2}-\d{2}""")

/** A date as the device stores it, in `contacts.contact`'s (`YYYY-MM-DD` or `--MM-DD`); `null` if it is none. */
internal fun ismouDate(device: String?): String? =
  when {
    device == null -> null
    device.startsWith("$NO_YEAR-") && FULL_DATE.matches(device) -> "--${device.substring(NO_YEAR.length + 1)}"
    FULL_DATE.matches(device) || YEARLESS_DATE.matches(device) -> device
    else -> null
  }

/** A date of `contacts.contact` as the device stores it: `--MM-DD` stays so, the date Android reads without a year. */
internal fun deviceDate(ismou: String): String =
  if (ismou.startsWith("$NO_YEAR-")) "--${ismou.substring(NO_YEAR.length + 1)}" else ismou

/** The words of a `custom` type: kept only for it, as `contacts.contact` does. */
internal fun labelFor(type: String, label: String?): String? = if (type == "custom") clipped(label, 60) else null

/** The text, trimmed, `null` when blank, cut to [max] characters (the core's limit for it). */
internal fun clipped(value: String?, max: Int): String? = value?.trim()?.take(max)?.ifEmpty { null }

/** A text of a JSON object: `null` when absent, null or blank. */
internal fun JSONObject.text(key: String): String? = if (isNull(key)) null else optString(key).trim().ifEmpty { null }

/** Sets a text, `null` included: an absent key would keep what the core stores for it. */
internal fun JSONObject.setText(key: String, value: String?): JSONObject = put(key, value ?: JSONObject.NULL)

/** The objects of a JSON array under [key], none when absent. */
internal fun JSONObject.list(key: String): List<JSONObject> {
  val array = optJSONArray(key) ?: return emptyList()
  return (0 until array.length()).mapNotNull { array.optJSONObject(it) }
}
