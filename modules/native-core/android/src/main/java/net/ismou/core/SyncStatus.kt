package net.ismou.core

import android.accounts.Account
import android.content.ContentResolver
import android.content.Context
import android.os.Bundle
import android.provider.CalendarContract
import android.provider.ContactsContract

/**
 * How the sync of an Android provider (`com.android.calendar`, `com.android.contacts`) with the
 * device account went last: what an app's screen shows. Kept in the app's preferences.
 */
object SyncStatus {
  data class Status(val lastSyncAt: Long?, val lastAttemptAt: Long?, val lastError: String?, val count: Int?) {
    /** When Android tries again after a failure: a period after the last try. */
    val nextAttemptAt: Long? get() = lastError?.let { lastAttemptAt?.plus(PERIOD_SECONDS * 1000) }
  }

  private fun preferences(context: Context) = context.getSharedPreferences("ismou-sync", Context.MODE_PRIVATE)

  fun succeeded(context: Context, authority: String, count: Int) {
    preferences(context)
      .edit()
      .putLong("$authority.at", System.currentTimeMillis())
      .putLong("$authority.tried", System.currentTimeMillis())
      .putInt("$authority.count", count)
      .remove("$authority.error")
      .apply()
  }

  fun failed(context: Context, authority: String, error: String) {
    preferences(context)
      .edit()
      .putString("$authority.error", error)
      .putLong("$authority.tried", System.currentTimeMillis())
      .apply()
  }

  fun of(context: Context, authority: String): Status {
    val preferences = preferences(context)
    return Status(
      lastSyncAt = preferences.getLong("$authority.at", 0).takeIf { it > 0 },
      lastAttemptAt = preferences.getLong("$authority.tried", 0).takeIf { it > 0 },
      lastError = preferences.getString("$authority.error", null),
      count = preferences.getInt("$authority.count", -1).takeIf { it >= 0 },
    )
  }

  /** Forgets how [authority] went: it starts afresh. */
  fun forget(context: Context, authority: String) {
    preferences(context).edit().apply {
      for (key in listOf("at", "tried", "error", "count")) remove("$authority.$key")
    }.apply()
  }

  fun clear(context: Context) {
    preferences(context).edit().clear().apply()
  }

  /** The providers the Ismou apps sync with, whichever of them are installed. */
  val AUTHORITIES = listOf(CalendarContract.AUTHORITY, ContactsContract.AUTHORITY)

  /** Lets Android sync every Ismou provider for [account]: once signed in, nothing to open. */
  fun enableAll(account: Account) {
    for (authority in AUTHORITIES) enable(account, authority)
  }

  /**
   * Lets Android sync [authority] for [account]: on its own, every [PERIOD_SECONDS] (Android's
   * shortest), and when changed on the device.
   */
  fun enable(account: Account, authority: String) {
    ContentResolver.setIsSyncable(account, authority, 1)
    ContentResolver.setSyncAutomatically(account, authority, true)
    ContentResolver.addPeriodicSync(account, authority, Bundle.EMPTY, PERIOD_SECONDS)
  }

  /** Stops Android syncing [authority] for [account] on its own; a sync asked for still runs. */
  fun disable(account: Account, authority: String) {
    ContentResolver.setSyncAutomatically(account, authority, false)
    ContentResolver.removePeriodicSync(account, authority, Bundle.EMPTY)
  }

  /** Whether Android syncs [authority] for [account] on its own. */
  fun isEnabled(account: Account, authority: String) = ContentResolver.getSyncAutomatically(account, authority)

  /** Asks Android to sync now, as a person asking for it. */
  fun requestNow(account: Account, authority: String) {
    ContentResolver.requestSync(
      account,
      authority,
      Bundle().apply {
        putBoolean(ContentResolver.SYNC_EXTRAS_MANUAL, true)
        putBoolean(ContentResolver.SYNC_EXTRAS_EXPEDITED, true)
      },
    )
  }

  fun isActive(account: Account, authority: String) =
    ContentResolver.isSyncActive(account, authority) || ContentResolver.isSyncPending(account, authority)

  private const val PERIOD_SECONDS = 15L * 60
}
