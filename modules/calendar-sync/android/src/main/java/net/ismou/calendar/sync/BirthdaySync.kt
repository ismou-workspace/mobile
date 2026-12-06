package net.ismou.calendar.sync

import android.accounts.Account
import android.content.ContentProviderClient
import android.content.ContentProviderOperation
import android.content.ContentUris
import android.content.ContentValues
import android.net.Uri
import android.provider.CalendarContract
import android.provider.CalendarContract.Calendars
import android.provider.CalendarContract.Events
import net.ismou.core.CoreApi
import net.ismou.core.CoreException
import net.ismou.core.Entity
import java.time.LocalDate
import java.time.ZoneOffset
import java.util.Locale

/**
 * The Birthdays calendar, as the Calendar web client shows it: not stored at Ismou, built from
 * the account's contacts (every provider's), each birthday an all-day event every year. A
 * read-only calendar of its own on the device, there only while the account has contacts to
 * read.
 *
 * Its events are named `birthday:<contact key>`, the calendar sync leaves them alone;
 * `SYNC_DATA1` holds what they were made from (the date and title), to rewrite only changes.
 */
class BirthdaySync(
  private val provider: ContentProviderClient,
  private val account: Account,
  private val api: CoreApi,
) {
  private val calendarsUri = syncAdapter(Calendars.CONTENT_URI)
  private val eventsUri = syncAdapter(Events.CONTENT_URI)
  private val french = Locale.getDefault().language == Locale.FRENCH.language

  suspend fun run() {
    val contacts =
      try {
        api.list(CONTACT_TYPE).entities
      } catch (refused: CoreException) {
        // The calendar may not read contacts (yet): no birthdays.
        if (!refused.isRefusal) throw refused
        null
      }
    val calendarId = findCalendar()
    if (contacts.isNullOrEmpty()) {
      calendarId?.let { provider.delete(ContentUris.withAppendedId(calendarsUri, it), null, null) }
      return
    }
    val id = calendarId ?: createCalendar() ?: return

    val existing = mutableMapOf<String, Pair<Long, String?>>()
    provider
      .query(eventsUri, arrayOf(Events._ID, Events._SYNC_ID, Events.SYNC_DATA1), "${Events.CALENDAR_ID}=?", arrayOf(id.toString()), null)
      ?.use { while (it.moveToNext()) existing[it.getString(1)] = it.getLong(0) to it.stringOrNull(2) }

    val operations = ArrayList<ContentProviderOperation>()
    for (contact in contacts) {
      val birthday = contact.data.optString("birthday").takeIf { DATE.matches(it) } ?: continue
      val key = "$EVENT_PREFIX${contact.ref.key()}"
      val title = titleOf(contact)
      val signature = "$birthday|$title"
      val local = existing.remove(key)
      if (local?.second == signature) continue
      val values = valuesOf(id, birthday, title).apply { put(Events.SYNC_DATA1, signature) }
      operations +=
        if (local != null) {
          ContentProviderOperation.newUpdate(ContentUris.withAppendedId(eventsUri, local.first)).withValues(values).build()
        } else {
          values.put(Events._SYNC_ID, key)
          ContentProviderOperation.newInsert(eventsUri).withValues(values).build()
        }
      if (operations.size >= BATCH) apply(operations)
    }
    for ((rowId, _) in existing.values) {
      operations += ContentProviderOperation.newDelete(ContentUris.withAppendedId(eventsUri, rowId)).build()
      if (operations.size >= BATCH) apply(operations)
    }
    apply(operations)
  }

  private fun findCalendar(): Long? =
    provider
      .query(
        calendarsUri,
        arrayOf(Calendars._ID),
        "${Calendars.ACCOUNT_NAME}=? AND ${Calendars.ACCOUNT_TYPE}=? AND ${Calendars._SYNC_ID}=?",
        arrayOf(account.name, account.type, CALENDAR_KEY),
        null,
      )?.use { if (it.moveToFirst()) it.getLong(0) else null }

  private fun createCalendar(): Long? {
    val values =
      ContentValues().apply {
        put(Calendars.ACCOUNT_NAME, account.name)
        put(Calendars.ACCOUNT_TYPE, account.type)
        put(Calendars._SYNC_ID, CALENDAR_KEY)
        put(Calendars.NAME, CALENDAR_KEY)
        put(Calendars.CALENDAR_DISPLAY_NAME, if (french) "Anniversaires" else "Birthdays")
        put(Calendars.CALENDAR_COLOR, CalendarSync.colorOf(COLOR))
        put(Calendars.CALENDAR_ACCESS_LEVEL, Calendars.CAL_ACCESS_READ)
        put(Calendars.OWNER_ACCOUNT, account.name)
        put(Calendars.SYNC_EVENTS, 1)
        put(Calendars.VISIBLE, 1)
        put(Calendars.CALENDAR_TIME_ZONE, "UTC")
      }
    return provider.insert(calendarsUri, values)?.let(ContentUris::parseId)
  }

  private fun titleOf(contact: Entity): String {
    val name = "${contact.data.optString("firstName")} ${contact.data.optString("lastName")}".trim()
    return if (french) "Anniversaire de $name" else "$name’s birthday"
  }

  /**
   * A yearly all-day event from the birthday. February 29th falls on the last day of February
   * in other years, as on the web.
   */
  private fun valuesOf(calendarId: Long, birthday: String, title: String): ContentValues {
    val date = LocalDate.parse(birthday)
    val start = date.atStartOfDay(ZoneOffset.UTC).toInstant().toEpochMilli()
    val rule =
      if (date.monthValue == 2 && date.dayOfMonth == 29) "FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1" else "FREQ=YEARLY"
    return ContentValues().apply {
      put(Events.CALENDAR_ID, calendarId)
      put(Events.TITLE, title)
      put(Events.ALL_DAY, 1)
      put(Events.DTSTART, start)
      put(Events.DURATION, "P1D")
      put(Events.EVENT_TIMEZONE, "UTC")
      put(Events.RRULE, rule)
      put(Events.AVAILABILITY, Events.AVAILABILITY_FREE)
      put(Events.STATUS, Events.STATUS_CONFIRMED)
      put(Events.DIRTY, 0)
    }
  }

  private fun apply(operations: ArrayList<ContentProviderOperation>) {
    if (operations.isEmpty()) return
    provider.applyBatch(ArrayList(operations))
    operations.clear()
  }

  private fun syncAdapter(uri: Uri): Uri =
    uri
      .buildUpon()
      .appendQueryParameter(CalendarContract.CALLER_IS_SYNCADAPTER, "true")
      .appendQueryParameter(Calendars.ACCOUNT_NAME, account.name)
      .appendQueryParameter(Calendars.ACCOUNT_TYPE, account.type)
      .build()

  companion object {
    const val CONTACT_TYPE = "contacts.contact"

    /** The calendar's `_SYNC_ID`, and its events' prefix: never an Ismou key (`provider/owner/id`). */
    const val CALENDAR_KEY = "birthdays"
    const val EVENT_PREFIX = "birthday:"

    /** The web's `BIRTHDAYS_COLOR`. */
    private const val COLOR = "violet"
    private const val BATCH = 100
    private val DATE = Regex("""\d{4}-\d{2}-\d{2}""")
  }
}
