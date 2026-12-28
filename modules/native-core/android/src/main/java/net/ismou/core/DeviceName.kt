package net.ismou.core

import android.content.Context
import android.os.Build
import android.provider.Settings

/** What the account's server calls this phone: in its list of devices and of synced phones. */
object DeviceName {
  private const val LENGTH = 60

  fun of(context: Context): String =
    choose(Settings.Global.getString(context.contentResolver, Settings.Global.DEVICE_NAME), Build.MODEL)

  /** The name the person gave the phone, else its model, cut at what the server takes. */
  fun choose(given: String?, model: String): String =
    (given?.trim()?.takeIf { it.isNotEmpty() } ?: model).take(LENGTH)
}
