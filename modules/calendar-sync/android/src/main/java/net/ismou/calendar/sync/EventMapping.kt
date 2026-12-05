package net.ismou.calendar.sync

import net.ismou.core.optStringOrNull
import org.json.JSONArray
import org.json.JSONObject
import java.time.DayOfWeek
import java.time.Instant
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter

/** A change Android's calendar made that an Ismou event can't hold (a monthly "2nd Tuesday"…). */
class UnsupportedEventException(message: String) : Exception(message)

/** An event as Android's calendar provider holds it (`CalendarContract.Events`). */
data class AndroidEvent(
  val title: String?,
  val description: String?,
  val location: String?,
  val allDay: Boolean,
  /** Milliseconds; all-day events start at a midnight in UTC. */
  val dtStart: Long,
  /** Non-repeating events only. */
  val dtEnd: Long?,
  /** Repeating events only (RFC 5545: `P3600S`, `P1D`). */
  val duration: String?,
  val timeZone: String,
  val rrule: String?,
  val exdate: String?,
)

/**
 * Ismou events (`calendar.event`'s data) as Android's calendar holds them, and back. Ismou's
 * series are a subset of RFC 5545 rules; anything wider is refused ([UnsupportedEventException]).
 */
object EventMapping {
  private val UTC: ZoneId = ZoneOffset.UTC
  private val ISO = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ssXXX")
  private val RFC_UTC = DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss'Z'").withZone(UTC)
  private val RFC_LOCAL = DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss")
  private val RFC_DATE = DateTimeFormatter.ofPattern("yyyyMMdd")

  private val WEEKDAYS =
    mapOf(
      "MO" to DayOfWeek.MONDAY,
      "TU" to DayOfWeek.TUESDAY,
      "WE" to DayOfWeek.WEDNESDAY,
      "TH" to DayOfWeek.THURSDAY,
      "FR" to DayOfWeek.FRIDAY,
      "SA" to DayOfWeek.SATURDAY,
      "SU" to DayOfWeek.SUNDAY,
    )

  fun zoneOf(id: String?): ZoneId = runCatching { ZoneId.of(id) }.getOrDefault(ZoneId.systemDefault())

  fun iso(instant: Instant, zone: ZoneId): String = ISO.format(instant.atZone(zone).toOffsetDateTime())

  fun instantOf(iso: String): Instant = OffsetDateTime.parse(iso).toInstant()

  // Ismou → Android ------------------------------------------------------------------------

  fun toAndroid(data: JSONObject): AndroidEvent {
    val zone = zoneOf(data.optString("timeZone"))
    val allDay = data.optBoolean("allDay")
    val start = instantOf(data.getString("start"))
    val end = instantOf(data.getString("end"))
    val recurrence = data.optJSONObject("recurrence")
    val dtStart: Long
    val dtEnd: Long
    if (allDay) {
      val startDate = start.atZone(zone).toLocalDate()
      val endDate = end.atZone(zone).toLocalDate().let { if (it.isAfter(startDate)) it else startDate.plusDays(1) }
      dtStart = startDate.atStartOfDay(UTC).toInstant().toEpochMilli()
      dtEnd = endDate.atStartOfDay(UTC).toInstant().toEpochMilli()
    } else {
      dtStart = start.toEpochMilli()
      dtEnd = maxOf(end.toEpochMilli(), dtStart)
    }
    val repeating = recurrence != null
    val exceptions = data.optJSONArray("exceptions") ?: JSONArray()
    return AndroidEvent(
      title = data.optStringOrNull("title"),
      description = data.optStringOrNull("description"),
      location = data.optStringOrNull("location"),
      allDay = allDay,
      dtStart = dtStart,
      dtEnd = if (repeating) null else dtEnd,
      duration = if (!repeating) null else if (allDay) "P${(dtEnd - dtStart) / DAY_MS}D" else "P${(dtEnd - dtStart) / 1000}S",
      timeZone = if (allDay) "UTC" else zone.id,
      rrule = recurrence?.let { ruleOf(it, zone, allDay) },
      exdate =
        (0 until exceptions.length())
          .map { instantOf(exceptions.getString(it)) }
          .map { if (allDay) it.atZone(zone).toLocalDate().atStartOfDay(UTC).toInstant() else it }
          .joinToString(",") { RFC_UTC.format(it) }
          .ifEmpty { null },
    )
  }

  private fun ruleOf(recurrence: JSONObject, zone: ZoneId, allDay: Boolean): String {
    val parts = mutableListOf("FREQ=${recurrence.getString("frequency").uppercase()}")
    val interval = recurrence.optInt("interval", 1)
    if (interval > 1) parts += "INTERVAL=$interval"
    val weekdays = recurrence.optJSONArray("weekdays")
    if (recurrence.getString("frequency") == "weekly" && weekdays != null && weekdays.length() > 0) {
      parts += "BYDAY=" + (0 until weekdays.length()).joinToString(",") { weekdays.getString(it) }
    }
    val end = recurrence.optJSONObject("end")
    when (end?.optString("kind")) {
      "count" -> parts += "COUNT=${end.getInt("count")}"
      "until" -> {
        val last = LocalDate.parse(end.getString("date"))
        parts +=
          if (allDay) {
            "UNTIL=${RFC_DATE.format(last)}"
          } else {
            // The last day an occurrence may start on, in the event's zone: up to its last second.
            "UNTIL=${RFC_UTC.format(last.plusDays(1).atStartOfDay(zone).toInstant().minusSeconds(1))}"
          }
      }
    }
    return parts.joinToString(";")
  }

  // Android → Ismou ------------------------------------------------------------------------

  /**
   * The body of a `create` or `update` (`CalendarEventInputSchema`). [zoneHint] is the zone the
   * event had at Ismou: Android keeps all-day events in UTC.
   */
  fun toInput(event: AndroidEvent, zoneHint: String?): JSONObject {
    val start: Instant
    val end: Instant
    val zone: ZoneId
    val endMs = event.dtEnd ?: (event.dtStart + durationMs(event.duration))
    if (event.allDay) {
      zone = zoneOf(zoneHint)
      val startDate = Instant.ofEpochMilli(event.dtStart).atZone(UTC).toLocalDate()
      val endDate =
        Instant.ofEpochMilli(endMs).atZone(UTC).toLocalDate().let { if (it.isAfter(startDate)) it else startDate.plusDays(1) }
      start = startDate.atStartOfDay(zone).toInstant()
      end = endDate.atStartOfDay(zone).toInstant()
    } else {
      zone = zoneOf(event.timeZone)
      start = Instant.ofEpochMilli(event.dtStart)
      end = Instant.ofEpochMilli(maxOf(endMs, event.dtStart + 60_000))
    }
    return JSONObject().apply {
      put("title", event.title?.trim()?.ifEmpty { null } ?: "—")
      put("description", event.description?.trim()?.take(4000)?.ifEmpty { null } ?: JSONObject.NULL)
      put("location", event.location?.trim()?.take(200)?.ifEmpty { null } ?: JSONObject.NULL)
      put("allDay", event.allDay)
      put("start", iso(start, zone))
      put("end", iso(end, zone))
      put("timeZone", zone.id)
      put("recurrence", event.rrule?.let { recurrenceOf(it, start.atZone(zone).toLocalDate(), zone) } ?: JSONObject.NULL)
    }
  }

  private fun recurrenceOf(rrule: String, startDate: LocalDate, zone: ZoneId): JSONObject {
    val rule =
      rrule.removePrefix("RRULE:").split(";").filter { it.isNotBlank() }.associate {
        val (name, value) = it.split("=", limit = 2).let { pair -> pair[0].uppercase() to pair.getOrElse(1) { "" } }
        name to value
      }
    val frequency =
      when (rule["FREQ"]) {
        "DAILY" -> "daily"
        "WEEKLY" -> "weekly"
        "MONTHLY" -> "monthly"
        "YEARLY" -> "yearly"
        else -> throw UnsupportedEventException("Unsupported repetition: $rrule")
      }
    val weekdays = mutableListOf<String>()
    for ((name, value) in rule) {
      when (name) {
        "FREQ", "INTERVAL", "COUNT", "UNTIL", "WKST" -> {}
        "BYDAY" -> {
          val days = value.split(",")
          if (frequency != "weekly" || days.any { it !in WEEKDAYS }) throw UnsupportedEventException("Unsupported repetition: $rrule")
          weekdays += days
        }
        "BYMONTHDAY" ->
          if (frequency !in setOf("monthly", "yearly") || value != startDate.dayOfMonth.toString()) {
            throw UnsupportedEventException("Unsupported repetition: $rrule")
          }
        "BYMONTH" ->
          if (frequency != "yearly" || value != startDate.monthValue.toString()) {
            throw UnsupportedEventException("Unsupported repetition: $rrule")
          }
        else -> throw UnsupportedEventException("Unsupported repetition: $rrule")
      }
    }
    val end =
      when {
        rule["COUNT"] != null -> JSONObject().put("kind", "count").put("count", rule.getValue("COUNT").toInt().coerceIn(1, 999))
        rule["UNTIL"] != null -> JSONObject().put("kind", "until").put("date", untilDate(rule.getValue("UNTIL"), zone).toString())
        else -> JSONObject().put("kind", "never")
      }
    return JSONObject().apply {
      put("frequency", frequency)
      put("interval", (rule["INTERVAL"]?.toIntOrNull() ?: 1).coerceIn(1, 99))
      put("weekdays", JSONArray(weekdays.distinct().sortedBy { WEEKDAYS.getValue(it) }))
      put("end", end)
    }
  }

  private fun untilDate(value: String, zone: ZoneId): LocalDate =
    when {
      value.length == 8 -> LocalDate.parse(value, RFC_DATE)
      value.endsWith("Z") -> Instant.from(RFC_UTC.parse(value)).atZone(zone).toLocalDate()
      else -> LocalDateTime.parse(value, RFC_LOCAL).toLocalDate()
    }

  /** The instants an `EXDATE` lists (comma-separated, UTC, floating, or dates). */
  fun exdateInstants(exdate: String?, zone: ZoneId): Set<Instant> =
    exdate
      .orEmpty()
      .split(",", "\n")
      .map { it.substringAfterLast(":").trim() }
      .filter { it.isNotEmpty() }
      .mapNotNull { value ->
        runCatching {
          when {
            value.length == 8 -> LocalDate.parse(value, RFC_DATE).atStartOfDay(UTC).toInstant()
            value.endsWith("Z") -> Instant.from(RFC_UTC.parse(value))
            else -> LocalDateTime.parse(value, RFC_LOCAL).atZone(zone).toInstant()
          }
        }.getOrNull()
      }.toSet()

  /** An occurrence's start as Ismou names it: all-day ones at midnight in the event's zone. */
  fun occurrenceStart(instanceTime: Instant, allDay: Boolean, zone: ZoneId): String =
    if (allDay) iso(instanceTime.atZone(UTC).toLocalDate().atStartOfDay(zone).toInstant(), zone) else iso(instanceTime, zone)

  /** RFC 5545 durations as Android writes them: `P3600S`, `PT1H`, `P1D`, `P2W`. */
  fun durationMs(duration: String?): Long {
    val match = DURATION.matchEntire(duration?.trim().orEmpty()) ?: return HOUR_MS
    val (sign, weeks, days, hours, minutes, seconds) = match.destructured
    val total =
      (weeks.toLongOrNull() ?: 0) * 7 * DAY_MS +
        (days.toLongOrNull() ?: 0) * DAY_MS +
        (hours.toLongOrNull() ?: 0) * HOUR_MS +
        (minutes.toLongOrNull() ?: 0) * 60_000 +
        (seconds.toLongOrNull() ?: 0) * 1000
    return if (sign == "-") -total else total
  }

  private val DURATION = Regex("""([+-]?)P(?:(\d+)W)?(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?""")
  private const val HOUR_MS = 3_600_000L
  const val DAY_MS = 86_400_000L
}
