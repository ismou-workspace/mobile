package net.ismou.core

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context

/** Tells the person a change made on the device didn't reach Ismou, and was undone. */
class SyncNotifier(private val context: Context) {
  private val manager = context.getSystemService(NotificationManager::class.java)

  /** The change to [title] was undone: the account may only view it ([readOnly]), or Ismou refused it. */
  fun notSaved(title: String?, readOnly: Boolean) {
    manager.createNotificationChannel(
      NotificationChannel(CHANNEL, context.getString(R.string.ismou_sync_channel), NotificationManager.IMPORTANCE_DEFAULT),
    )
    val name = title?.trim()?.ifEmpty { null } ?: context.getString(R.string.ismou_sync_untitled)
    val text =
      context.getString(if (readOnly) R.string.ismou_sync_read_only else R.string.ismou_sync_refused, name)
    val notification =
      Notification
        .Builder(context, CHANNEL)
        .setSmallIcon(android.R.drawable.stat_notify_sync_noanim)
        .setContentTitle(context.getString(R.string.ismou_sync_not_saved))
        .setContentText(text)
        .setStyle(Notification.BigTextStyle().bigText(text))
        .setAutoCancel(true)
        .build()
    // Without the permission (Android 13+, refused), Android drops it: the change is undone anyway.
    runCatching { manager.notify(name.hashCode(), notification) }
  }

  private companion object {
    const val CHANNEL = "ismou-sync"
  }
}
