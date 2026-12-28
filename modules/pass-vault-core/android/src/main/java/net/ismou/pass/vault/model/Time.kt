package net.ismou.pass.vault.model

import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

/** Instants as Pass writes them: `Date.prototype.toISOString()` (UTC, milliseconds, `Z`). */
object Time {
  fun iso(millis: Long): String {
    val format = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US)
    format.timeZone = TimeZone.getTimeZone("UTC")
    return format.format(Date(millis))
  }
}
