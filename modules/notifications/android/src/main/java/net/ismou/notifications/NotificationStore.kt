package net.ismou.notifications

import android.content.Context

/** What the notifications keep on the phone: the switches, the looks, what was shown. */
class NotificationStore(context: Context) {
  private val preferences = context.getSharedPreferences("ismou-notifications", Context.MODE_PRIVATE)

  var enabled: Boolean
    get() = preferences.getBoolean("enabled", false)
    set(value) = preferences.edit().putBoolean("enabled", value).apply()

  var live: Boolean
    get() = preferences.getBoolean("live", false)
    set(value) = preferences.edit().putBoolean("live", value).apply()

  /** Android's permission was asked once: a refusal since then is a refusal. */
  var asked: Boolean
    get() = preferences.getBoolean("asked", false)
    set(value) = preferences.edit().putBoolean("asked", value).apply()

  val lastCheckAt: Long? get() = preferences.getLong("checkedAt", 0).takeIf { it > 0 }

  /** `unreachable` or `sign-in-required`: how the last look failed. */
  val lastError: String? get() = preferences.getString("error", null)

  fun checked(error: String?) =
    preferences.edit().putLong("checkedAt", System.currentTimeMillis()).putString("error", error).apply()

  var shown: Shown
    get() = NotificationAnswer.decode(preferences.getString("shown", null))
    set(value) = preferences.edit().putString("shown", NotificationAnswer.encode(value)).apply()

  /** Switching off or signing out: the next first look starts afresh. */
  fun forget() =
    preferences.edit().remove("shown").remove("checkedAt").remove("error").apply()
}
