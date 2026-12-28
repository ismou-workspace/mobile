package net.ismou.contacts

import android.app.Service
import android.content.Intent
import android.os.IBinder

/** What Android binds to run the contacts sync of the device's Ismou account. */
class ContactsSyncService : Service() {
  private lateinit var adapter: ContactsSyncAdapter

  override fun onCreate() {
    super.onCreate()
    adapter = ContactsSyncAdapter(applicationContext)
  }

  override fun onBind(intent: Intent?): IBinder = adapter.syncAdapterBinder
}
