package net.ismou.notifications

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent

/** Shows what a plan says: one channel per app, so Android's settings silence an app. */
class NotificationPoster(private val context: Context) {
  private val manager = context.getSystemService(NotificationManager::class.java)

  fun apply(plan: Plan, server: String) {
    plan.withdraw.forEach { manager.cancel(it, ID) }
    plan.show.asReversed().forEach { show(it, server) }
    if (plan.others > 0) others(plan.others, server)
  }

  private fun show(notice: Notice, server: String) {
    val channel = "app-${notice.appId}"
    manager.createNotificationChannel(
      NotificationChannel(channel, notice.appName, NotificationManager.IMPORTANCE_DEFAULT),
    )
    val url = NotificationLinks.safe(notice.url, server)
    val notification =
      builder(channel)
        .setContentTitle(notice.title)
        .setContentText(notice.body)
        .setStyle(Notification.BigTextStyle().bigText(notice.body))
        .setSubText(notice.appName)
        .setWhen(notice.createdAt)
        .setShowWhen(true)
        // On a locked screen, the app's name only.
        .setVisibility(Notification.VISIBILITY_PRIVATE)
        .setPublicVersion(builder(channel).setContentTitle(notice.appName).build())
        .setContentIntent(tap(notice.key, notice.id, notice.appId, url))
        .build()
    runCatching { manager.notify(notice.key, ID, notification) }
  }

  private fun others(count: Int, server: String) {
    manager.createNotificationChannel(
      NotificationChannel(OTHERS, context.applicationInfo.loadLabel(context.packageManager), NotificationManager.IMPORTANCE_LOW),
    )
    val notification =
      builder(OTHERS)
        .setContentTitle(context.resources.getQuantityString(R.plurals.ismou_notifications_others, count, count))
        .setContentIntent(tap(OTHERS, null, null, server))
        .build()
    runCatching { manager.notify(OTHERS, ID, notification) }
  }

  private fun builder(channel: String) =
    Notification.Builder(context, channel).setSmallIcon(R.drawable.ismou_notification).setAutoCancel(true)

  private fun tap(key: String, id: String?, appId: String?, url: String): PendingIntent =
    PendingIntent.getActivity(
      context,
      key.hashCode(),
      Intent(context, NotificationTapActivity::class.java)
        // Makes each notification's intent its own.
        .setAction(key)
        .putExtra(NotificationTapActivity.EXTRA_ID, id)
        .putExtra(NotificationTapActivity.EXTRA_APP, appId)
        .putExtra(NotificationTapActivity.EXTRA_URL, url)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )

  /** Takes away every notification of the account. */
  fun withdraw(posted: List<Posted>) {
    posted.forEach { manager.cancel(it.key, ID) }
    manager.cancel(OTHERS, ID)
  }

  private companion object {
    const val ID = 1
    const val OTHERS = "others"
  }
}
