package net.ismou.calendar.sync

import android.accounts.Account
import android.app.Service
import android.content.ContentProviderClient
import android.content.Context
import android.content.Intent
import android.content.SyncResult
import android.os.IBinder
import net.ismou.core.CoreApi
import net.ismou.core.IsmouSyncAdapter
import net.ismou.core.SyncNotifier
import net.ismou.core.TokenScope

/** Where Android finds the sync adapter of Ismou's calendars. */
class CalendarSyncService : Service() {
  override fun onBind(intent: Intent?): IBinder = adapter(applicationContext).syncAdapterBinder

  private companion object {
    private var instance: CalendarSyncAdapter? = null

    @Synchronized
    fun adapter(context: Context) = instance ?: CalendarSyncAdapter(context).also { instance = it }
  }
}

/** Syncs Ismou's calendars with Android's: Samsung Calendar, or any calendar app, shows them. */
class CalendarSyncAdapter(context: Context) : IsmouSyncAdapter(context, TokenScope.CALENDAR) {
  override suspend fun sync(account: Account, provider: ContentProviderClient, api: CoreApi, result: SyncResult): Int =
    CalendarSync(provider, account, api, SyncNotifier(context)).run(result)
}
