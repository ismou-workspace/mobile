package net.ismou.notifications

import android.content.Context

/** Starts and stops what the two switches say. */
object NotificationSwitches {
  fun apply(context: Context) {
    val store = NotificationStore(context)
    if (store.enabled) NotificationsWorker.schedule(context) else NotificationsWorker.cancel(context)
    if (store.enabled && store.live) {
      // Android may refuse a start from the background: the next opening of the app starts it.
      runCatching { LiveNotificationsService.start(context) }
    } else {
      LiveNotificationsService.stop(context)
    }
  }

  fun setEnabled(context: Context, enabled: Boolean) {
    val store = NotificationStore(context)
    store.enabled = enabled
    if (!enabled) {
      NotificationPoster(context).withdraw(store.shown.posted)
      store.forget()
    }
    apply(context)
  }
}
