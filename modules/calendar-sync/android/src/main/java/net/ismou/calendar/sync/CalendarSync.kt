package net.ismou.calendar.sync

import android.accounts.Account
import android.content.ContentProviderClient
import android.content.ContentProviderOperation
import android.content.ContentUris
import android.content.ContentValues
import android.content.SyncResult
import android.database.Cursor
import android.net.Uri
import android.provider.CalendarContract
import android.provider.CalendarContract.Calendars
import android.provider.CalendarContract.Events
import android.util.Log
import net.ismou.core.CoreApi
import net.ismou.core.CoreException
import net.ismou.core.Entity
import net.ismou.core.EntityPointer
import net.ismou.core.EntityRef
import net.ismou.core.SyncNotifier
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.time.Duration
import java.time.Instant
import java.time.ZoneOffset

/** One of the device account's calendars, as Android holds it. */
private data class LocalCalendar(
  val id: Long,
  val key: String,
  val ref: EntityRef,
  val via: EntityPointer?,
  val writable: Boolean,
)

/** An event Android's calendar changed, to send to Ismou. */
private data class ChangedEvent(
  val id: Long,
  val syncId: String?,
  val calendarId: Long,
  val deleted: Boolean,
  val status: Int?,
  val originalId: Long?,
  val originalSyncId: String?,
  val originalInstanceTime: Long?,
  val originalAllDay: Boolean,
  val event: AndroidEvent,
  /** What the last sync left: the share, the calendar, the removed occurrences, the zone. */
  val via: EntityPointer?,
  val syncedCalendarKey: String?,
  val syncedExdate: String?,
  val zoneHint: String?,
) {
  val isException get() = originalId != null || originalSyncId != null
}

/**
 * Syncs the Ismou calendars of [account] with Android's calendar provider: calendars come down
 * (Ismou names them), changes made on the device go up, then events come down.
 *
 * Columns the sync keeps on events: `SYNC_DATA1` the Ismou version (`updatedAt`), `SYNC_DATA2`
 * the share (`via`), `SYNC_DATA3` the calendar it was synced in, `SYNC_DATA4` its `EXDATE` then,
 * `SYNC_DATA5` its Ismou time zone. On calendars: `CAL_SYNC1` the share. The Birthdays calendar
 * follows, from the contacts (`BirthdaySync`).
 */
class CalendarSync(
  private val provider: ContentProviderClient,
  private val account: Account,
  private val api: CoreApi,
  private val notifier: SyncNotifier,
) {
  private val calendarsUri = syncAdapter(Calendars.CONTENT_URI)
  private val eventsUri = syncAdapter(Events.CONTENT_URI)
  private val accountSelection = "${Events.ACCOUNT_NAME}=? AND ${Events.ACCOUNT_TYPE}=?"
  private val accountArgs = arrayOf(account.name, account.type)

  /** Returns how many events the device holds for the account. */
  suspend fun run(result: SyncResult): Int {
    val calendars = pullCalendars()
    pushEvents(calendars, result)
    val count = pullEvents(calendars, result)
    BirthdaySync(provider, account, api).run()
    return count
  }

  // Calendars ------------------------------------------------------------------------------

  private suspend fun pullCalendars(): Map<Long, LocalCalendar> {
    val remote = api.list(CALENDAR_TYPE).entities
    val local = mutableMapOf<String, Long>()
    provider.query(calendarsUri, arrayOf(Calendars._ID, Calendars._SYNC_ID), accountSelection, accountArgs, null)?.use {
      while (it.moveToNext()) it.stringOrNull(1)?.let { key -> local[key] = it.getLong(0) }
    }
    // The birthdays are no Ismou calendar: `BirthdaySync` keeps them.
    local.remove(BirthdaySync.CALENDAR_KEY)
    val calendars = mutableMapOf<Long, LocalCalendar>()
    for (entity in remote) {
      val key = entity.ref.key()
      val values =
        ContentValues().apply {
          put(Calendars.NAME, key)
          put(Calendars.CALENDAR_DISPLAY_NAME, entity.data.optString("name"))
          put(Calendars.CALENDAR_COLOR, colorOf(entity.data.optString("color")))
          put(
            Calendars.CALENDAR_ACCESS_LEVEL,
            if (entity.can(WRITE)) Calendars.CAL_ACCESS_OWNER else Calendars.CAL_ACCESS_READ,
          )
          put(Calendars.OWNER_ACCOUNT, account.name)
          put(Calendars.CAL_SYNC1, entity.via?.toString())
        }
      var id = local.remove(key)
      if (id != null) {
        provider.update(ContentUris.withAppendedId(calendarsUri, id), values, null, null)
      } else {
        values.put(Calendars.ACCOUNT_NAME, account.name)
        values.put(Calendars.ACCOUNT_TYPE, account.type)
        values.put(Calendars._SYNC_ID, key)
        values.put(Calendars.SYNC_EVENTS, 1)
        // Calendars bridged from elsewhere (Google…) are likely on the device already.
        values.put(Calendars.VISIBLE, if (entity.ref.providerId == CALENDAR_APP) 1 else 0)
        values.put(Calendars.CALENDAR_TIME_ZONE, java.util.TimeZone.getDefault().id)
        values.put(
          Calendars.ALLOWED_REMINDERS,
          "${CalendarContract.Reminders.METHOD_DEFAULT},${CalendarContract.Reminders.METHOD_ALERT}",
        )
        values.put(Calendars.ALLOWED_AVAILABILITY, "${Events.AVAILABILITY_BUSY},${Events.AVAILABILITY_FREE}")
        id = provider.insert(calendarsUri, values)?.let(ContentUris::parseId) ?: continue
      }
      calendars[id] = LocalCalendar(id, key, entity.ref, entity.via, entity.can(WRITE))
    }
    for (gone in local.values) provider.delete(ContentUris.withAppendedId(calendarsUri, gone), null, null)
    return calendars
  }

  // Up -------------------------------------------------------------------------------------

  private suspend fun pushEvents(calendars: Map<Long, LocalCalendar>, result: SyncResult) {
    val changed =
      provider
        .query(
          eventsUri,
          PUSH_COLUMNS,
          "$accountSelection AND (${Events.DIRTY}=1 OR ${Events.DELETED}=1)",
          accountArgs,
          null,
        )?.use { cursor -> generateSequence { if (cursor.moveToNext()) changedEventOf(cursor) else null }.toList() }
        .orEmpty()
        // A series before its exceptions.
        .sortedBy { it.isException }
    for (event in changed) {
      try {
        push(event, calendars)
        result.stats.numUpdates++
      } catch (unsupported: UnsupportedEventException) {
        Log.i(TAG, "Reverting ${event.id}: ${unsupported.message}")
        revert(event)
        notifier.notSaved(event.event.title, unsupported = true)
      } catch (refused: CoreException) {
        if (!refused.isRefusal) throw refused
        Log.i(TAG, "Ismou refused ${event.id}: ${refused.status} ${refused.message}")
        revert(event)
        notifier.notSaved(event.event.title, unsupported = false)
      }
    }
  }

  private suspend fun push(event: ChangedEvent, calendars: Map<Long, LocalCalendar>) {
    if (event.isException) return pushException(event)
    val calendar = calendars[event.calendarId] ?: return
    val ref = event.syncId?.let { EntityRef.fromKey(EVENT_TYPE, it) }
    if (event.deleted) {
      if (ref != null) ignoringGone { api.delete(ref, event.via) }
      deleteRow(event.id)
      return
    }
    if (!calendar.writable) throw CoreException(403, "The calendar is read-only.")
    val input = EventMapping.toInput(event.event, event.zoneHint)
    if (ref == null || event.syncedCalendarKey != calendar.key) {
      // New, or moved to another calendar: made there, then removed from the old one.
      val created = api.create(EVENT_TYPE, calendar.ref.providerId, input, calendar.parent(), calendar.via)
      if (ref != null) ignoringGone { api.delete(ref, event.via) }
      return markSynced(event.id, created, calendar, event.event.exdate)
    }
    val zone = EventMapping.zoneOf(event.zoneHint ?: event.event.timeZone)
    val removed =
      EventMapping.exdateInstants(event.event.exdate, zone) - EventMapping.exdateInstants(event.syncedExdate, zone)
    for (instant in removed) {
      deleteOccurrence(ref, event.via, EventMapping.occurrenceStart(instant, event.event.allDay, zone))
    }
    val updated = api.update(ref, input, event.via)
    markSynced(event.id, updated, calendar, event.event.exdate)
  }

  /**
   * One occurrence of a series changed on the device. Removing it is an Ismou operation; Ismou
   * series have no changed occurrences, so any other change is undone.
   */
  private suspend fun pushException(event: ChangedEvent) {
    val master = event.originalId?.let { masterOf(it) }
    val masterKey = event.originalSyncId ?: master?.syncId
    val cancelled = event.deleted || event.status == Events.STATUS_CANCELED
    if (cancelled && masterKey != null && event.originalInstanceTime != null) {
      val zone = EventMapping.zoneOf(master?.zoneHint ?: master?.event?.timeZone)
      val start = EventMapping.occurrenceStart(Instant.ofEpochMilli(event.originalInstanceTime), event.originalAllDay, zone)
      deleteOccurrence(EntityRef.fromKey(EVENT_TYPE, masterKey) ?: return, master?.via, start)
      deleteRow(event.id)
      return
    }
    deleteRow(event.id)
    if (!cancelled) throw UnsupportedEventException("Ismou series don't take changes to one occurrence.")
  }

  private suspend fun deleteOccurrence(ref: EntityRef, via: EntityPointer?, start: String) {
    val body = JSONObject().put("start", start).toString().toRequestBody(JSON)
    api.operation(ref, DELETE_OCCURRENCE, via) { post(body) }.use { response ->
      if (!response.isSuccessful && response.code != 404) {
        throw api.errorOf(response.code, response.body?.string().orEmpty())
      }
    }
  }

  /** Undoes a change Ismou won't take: the next pull writes the event back as Ismou has it. */
  private fun revert(event: ChangedEvent) {
    if (event.isException || event.syncId == null) return deleteRow(event.id)
    provider.update(
      ContentUris.withAppendedId(eventsUri, event.id),
      ContentValues().apply {
        put(Events.DIRTY, 0)
        put(Events.DELETED, 0)
        putNull(Events.SYNC_DATA1)
      },
      null,
      null,
    )
  }

  private fun markSynced(rowId: Long, entity: Entity, calendar: LocalCalendar, exdate: String?) {
    provider.update(
      ContentUris.withAppendedId(eventsUri, rowId),
      ContentValues().apply {
        put(Events._SYNC_ID, entity.ref.key())
        put(Events.DIRTY, 0)
        put(Events.SYNC_DATA1, entity.updatedAt)
        put(Events.SYNC_DATA2, entity.via?.toString())
        put(Events.SYNC_DATA3, calendar.key)
        put(Events.SYNC_DATA4, exdate)
        put(Events.SYNC_DATA5, entity.data.optString("timeZone"))
      },
      null,
      null,
    )
  }

  private fun masterOf(id: Long): ChangedEvent? =
    provider.query(ContentUris.withAppendedId(eventsUri, id), PUSH_COLUMNS, null, null, null)?.use {
      if (it.moveToFirst()) changedEventOf(it) else null
    }

  private fun deleteRow(id: Long) {
    provider.delete(ContentUris.withAppendedId(eventsUri, id), null, null)
  }

  // Down -----------------------------------------------------------------------------------

  private suspend fun pullEvents(calendars: Map<Long, LocalCalendar>, result: SyncResult): Int {
    val byKey = calendars.values.associateBy { it.key }
    val remote = LinkedHashMap<String, Entity>()
    val now = Instant.now()
    val end = now.plus(Duration.ofDays(FUTURE_DAYS))
    var from = now.minus(Duration.ofDays(PAST_DAYS))
    while (from.isBefore(end)) {
      val to = minOf(from.plus(Duration.ofDays(RANGE_DAYS)), end)
      val params = mapOf("from" to EventMapping.iso(from, ZoneOffset.UTC), "to" to EventMapping.iso(to, ZoneOffset.UTC))
      for (entity in api.list(EVENT_TYPE, params).entities) remote[entity.ref.key()] = entity
      from = to
    }

    data class Local(val id: Long, val version: String?, val dirty: Boolean, val calendarId: Long)
    val locals = mutableMapOf<String, Local>()
    provider
      .query(
        eventsUri,
        arrayOf(Events._ID, Events._SYNC_ID, Events.SYNC_DATA1, Events.DIRTY, Events.DELETED, Events.CALENDAR_ID),
        "$accountSelection AND ${Events._SYNC_ID} IS NOT NULL AND ${Events._SYNC_ID} NOT LIKE ? AND ${Events.ORIGINAL_ID} IS NULL AND ${Events.ORIGINAL_SYNC_ID} IS NULL",
        accountArgs + "${BirthdaySync.EVENT_PREFIX}%",
        null,
      )?.use {
        while (it.moveToNext()) {
          locals[it.getString(1)] = Local(it.getLong(0), it.stringOrNull(2), it.getInt(3) == 1 || it.getInt(4) == 1, it.getLong(5))
        }
      }

    val operations = ArrayList<ContentProviderOperation>()
    var count = 0
    for ((key, entity) in remote) {
      val parent = entity.parent ?: continue
      val calendar = byKey[EntityRef(CALENDAR_TYPE, entity.ref.providerId, entity.ref.ownerId, parent.id).key()] ?: continue
      val local = locals.remove(key)
      count++
      if (local != null && (local.dirty || (local.version == entity.updatedAt && local.calendarId == calendar.id))) continue
      val values =
        runCatching { valuesOf(entity, calendar) }
          .onFailure { Log.w(TAG, "Skipping event $key", it) }
          .getOrNull() ?: continue
      operations +=
        if (local != null) {
          result.stats.numUpdates++
          ContentProviderOperation.newUpdate(ContentUris.withAppendedId(eventsUri, local.id)).withValues(values).build()
        } else {
          result.stats.numInserts++
          values.put(Events._SYNC_ID, key)
          ContentProviderOperation.newInsert(eventsUri).withValues(values).build()
        }
      if (operations.size >= BATCH) apply(operations)
    }
    for (stale in locals.values) {
      if (stale.dirty) continue
      result.stats.numDeletes++
      operations += ContentProviderOperation.newDelete(ContentUris.withAppendedId(eventsUri, stale.id)).build()
      if (operations.size >= BATCH) apply(operations)
    }
    apply(operations)
    return count
  }

  private fun valuesOf(entity: Entity, calendar: LocalCalendar): ContentValues {
    val event = EventMapping.toAndroid(entity.data)
    return ContentValues().apply {
      put(Events.CALENDAR_ID, calendar.id)
      put(Events.TITLE, event.title)
      put(Events.DESCRIPTION, event.description)
      put(Events.EVENT_LOCATION, event.location)
      put(Events.ALL_DAY, if (event.allDay) 1 else 0)
      put(Events.DTSTART, event.dtStart)
      put(Events.DTEND, event.dtEnd)
      put(Events.DURATION, event.duration)
      put(Events.EVENT_TIMEZONE, event.timeZone)
      put(Events.RRULE, event.rrule)
      put(Events.EXDATE, event.exdate)
      put(Events.STATUS, Events.STATUS_CONFIRMED)
      put(Events.DIRTY, 0)
      put(Events.SYNC_DATA1, entity.updatedAt)
      put(Events.SYNC_DATA2, entity.via?.toString())
      put(Events.SYNC_DATA3, calendar.key)
      put(Events.SYNC_DATA4, event.exdate)
      put(Events.SYNC_DATA5, entity.data.optString("timeZone"))
    }
  }

  private fun apply(operations: ArrayList<ContentProviderOperation>) {
    if (operations.isEmpty()) return
    provider.applyBatch(ArrayList(operations))
    operations.clear()
  }

  // Helpers --------------------------------------------------------------------------------

  private fun changedEventOf(cursor: Cursor) =
    ChangedEvent(
      id = cursor.getLong(0),
      syncId = cursor.stringOrNull(1),
      calendarId = cursor.getLong(2),
      deleted = cursor.getInt(3) == 1,
      status = cursor.intOrNull(4),
      originalId = cursor.longOrNull(5),
      originalSyncId = cursor.stringOrNull(6),
      originalInstanceTime = cursor.longOrNull(7),
      originalAllDay = cursor.getInt(8) == 1,
      event =
        AndroidEvent(
          title = cursor.stringOrNull(9),
          description = cursor.stringOrNull(10),
          location = cursor.stringOrNull(11),
          allDay = cursor.getInt(12) == 1,
          dtStart = cursor.getLong(13),
          dtEnd = cursor.longOrNull(14),
          duration = cursor.stringOrNull(15),
          timeZone = cursor.stringOrNull(16) ?: "UTC",
          rrule = cursor.stringOrNull(17),
          exdate = cursor.stringOrNull(18),
        ),
      via = cursor.stringOrNull(19)?.let(::pointerOf),
      syncedCalendarKey = cursor.stringOrNull(20),
      syncedExdate = cursor.stringOrNull(21),
      zoneHint = cursor.stringOrNull(22),
    )

  private fun syncAdapter(uri: Uri): Uri =
    uri
      .buildUpon()
      .appendQueryParameter(CalendarContract.CALLER_IS_SYNCADAPTER, "true")
      .appendQueryParameter(Calendars.ACCOUNT_NAME, account.name)
      .appendQueryParameter(Calendars.ACCOUNT_TYPE, account.type)
      .build()

  private fun LocalCalendar.parent() = "${ref.ownerId}:${ref.id}"

  private suspend fun ignoringGone(block: suspend () -> Unit) {
    try {
      block()
    } catch (gone: CoreException) {
      if (!gone.isNotFound) throw gone
    }
  }

  companion object {
    private const val TAG = "IsmouCalendarSync"
    const val CALENDAR_TYPE = "calendar.calendar"
    const val EVENT_TYPE = "calendar.event"
    private const val DELETE_OCCURRENCE = "delete-occurrence"
    private const val WRITE = "write"

    /** The calendar app's own calendars are shown at once; bridged ones are left to the person. */
    private const val CALENDAR_APP = "calendar"
    private const val PAST_DAYS = 90L
    private const val FUTURE_DAYS = 400L

    /** One list asks at most `MAX_EVENT_RANGE_DAYS` (100). */
    private const val RANGE_DAYS = 99L
    private const val BATCH = 100
    private val JSON = "application/json".toMediaType()

    private val PUSH_COLUMNS =
      arrayOf(
        Events._ID,
        Events._SYNC_ID,
        Events.CALENDAR_ID,
        Events.DELETED,
        Events.STATUS,
        Events.ORIGINAL_ID,
        Events.ORIGINAL_SYNC_ID,
        Events.ORIGINAL_INSTANCE_TIME,
        Events.ORIGINAL_ALL_DAY,
        Events.TITLE,
        Events.DESCRIPTION,
        Events.EVENT_LOCATION,
        Events.ALL_DAY,
        Events.DTSTART,
        Events.DTEND,
        Events.DURATION,
        Events.EVENT_TIMEZONE,
        Events.RRULE,
        Events.EXDATE,
        Events.SYNC_DATA2,
        Events.SYNC_DATA3,
        Events.SYNC_DATA4,
        Events.SYNC_DATA5,
      )

    /** The design system's palette (`CALENDAR_COLORS`). */
    private val COLORS =
      mapOf(
        "blue" to 0xFF3B82F6,
        "cyan" to 0xFF06B6D4,
        "green" to 0xFF22C55E,
        "violet" to 0xFF8B5CF6,
        "yellow" to 0xFFEAB308,
        "orange" to 0xFFF97316,
        "red" to 0xFFEF4444,
      )

    fun colorOf(name: String): Int = (COLORS[name] ?: COLORS.getValue("blue")).toInt()

    private fun pointerOf(value: String): EntityPointer? =
      value.split(":", limit = 2).takeIf { it.size == 2 }?.let { EntityPointer(it[0], it[1]) }
  }
}

internal fun Cursor.stringOrNull(index: Int): String? = if (isNull(index)) null else getString(index)

internal fun Cursor.longOrNull(index: Int): Long? = if (isNull(index)) null else getLong(index)

internal fun Cursor.intOrNull(index: Int): Int? = if (isNull(index)) null else getInt(index)
