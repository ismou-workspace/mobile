package net.ismou.contacts.sync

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

/** Where Android finds the sync adapter of Ismou's contacts. */
class ContactsSyncService : Service() {
  override fun onBind(intent: Intent?): IBinder = adapter(applicationContext).syncAdapterBinder

  private companion object {
    private var instance: ContactsSyncAdapter? = null

    @Synchronized
    fun adapter(context: Context) = instance ?: ContactsSyncAdapter(context).also { instance = it }
  }
}

/** Syncs Ismou's contacts with Android's: Samsung Contacts, or any contacts app, shows them. */
class ContactsSyncAdapter(context: Context) : IsmouSyncAdapter(context, TokenScope.CONTACTS) {
  override suspend fun sync(account: Account, provider: ContentProviderClient, api: CoreApi, result: SyncResult): Int =
    ContactsSync(provider, account, api, SyncNotifier(context)).run(result)
}
