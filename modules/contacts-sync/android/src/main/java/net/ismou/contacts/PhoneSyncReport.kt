package net.ismou.contacts

import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

/** How this phone's synchronisation stands, as `PhoneSyncReport` of Contacts' contracts names it. */
internal fun syncState(allowed: Boolean, enabled: Boolean, failed: Boolean): String =
  when {
    !allowed -> "blocked"
    !enabled -> "off"
    failed -> "failed"
    else -> "on"
  }

internal fun syncReport(name: String, state: String, count: Int?, lastSyncAt: Long?, nextAttemptAt: Long?): JSONObject =
  JSONObject()
    .put("name", name)
    .put("state", state)
    .put("count", count ?: JSONObject.NULL)
    .put("lastSyncAt", instant(lastSyncAt))
    .put("nextAttemptAt", instant(nextAttemptAt))

private fun instant(millis: Long?): Any =
  millis?.let {
    SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US).apply { timeZone = TimeZone.getTimeZone("UTC") }.format(Date(it))
  } ?: JSONObject.NULL
