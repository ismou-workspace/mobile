package net.ismou.notifications

import android.annotation.SuppressLint
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.PowerManager
import android.provider.Settings
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** The notifications' switches and state, to the Ismou app's screen (`src/index.ts`). */
class IsmouNotificationsModule : Module() {
  private val context: Context
    get() = appContext.reactContext?.applicationContext ?: throw CodedException("NO_CONTEXT", "No Android context.", null)

  override fun definition() =
    ModuleDefinition {
      Name("IsmouNotifications")

      // Opening the app starts again what the switches say.
      OnCreate { NotificationSwitches.apply(context) }

      AsyncFunction("getStatus") {
        val store = NotificationStore(context)
        val allowed = context.getSystemService(NotificationManager::class.java).areNotificationsEnabled()
        mapOf(
          "permission" to
            when {
              allowed -> "granted"
              store.asked -> "denied"
              else -> "ask"
            },
          "enabled" to store.enabled,
          "live" to store.live,
          "unrestricted" to
            context.getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(context.packageName),
          "lastCheckAt" to store.lastCheckAt,
          "lastError" to store.lastError,
        )
      }

      AsyncFunction("setAsked") { NotificationStore(context).asked = true }

      AsyncFunction("setEnabled") Coroutine { on: Boolean ->
        NotificationSwitches.setEnabled(context, on)
        // The first look keeps what is already there from being shown.
        if (on) NotificationCheck.run(context)
      }

      AsyncFunction("setLive") { on: Boolean ->
        NotificationStore(context).live = on
        NotificationSwitches.apply(context)
      }

      AsyncFunction("checkNow") Coroutine { -> NotificationCheck.run(context) }

      AsyncFunction("openSystemSettings") {
        open(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName))
      }

      AsyncFunction("askUnrestricted") { askUnrestricted() }
    }

  // No store to refuse it: without this, Android cuts the network in deep sleep.
  @SuppressLint("BatteryLife")
  private fun askUnrestricted() {
    open(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:${context.packageName}")))
  }

  private fun open(intent: Intent) {
    context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
  }
}
