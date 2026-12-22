package net.ismou.authenticator

import android.app.Service
import android.content.Intent
import android.os.Binder
import android.os.IBinder

/**
 * Nothing to call: an app binds it while the authenticator mints it a token, which lends this
 * process the app's standing, its network with it (`HubConnection` in `native-core`).
 */
class HubService : Service() {
  override fun onBind(intent: Intent): IBinder = Binder()
}
