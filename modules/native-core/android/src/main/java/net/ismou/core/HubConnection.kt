package net.ismou.core

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.ServiceConnection
import android.os.IBinder
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.withTimeoutOrNull

/**
 * Holds the Ismou app as important as the app asking it for a token, while it mints one. Its
 * authenticator is called by the system, not by that app: alone, it runs in the background, where
 * Android may cut it off the network (a host that "can't be resolved"), with power saving above
 * all. Bound from here, it has the network this app has.
 */
internal object HubConnection {
  /** The empty service of the Ismou app made for this (the `authenticator` module). */
  private const val SERVICE = "net.ismou.authenticator.HubService"
  private const val CONNECT_TIMEOUT_MS = 3_000L

  suspend fun <Result> held(context: Context, request: suspend () -> Result): Result {
    val connected = CompletableDeferred<Unit>()
    val connection =
      object : ServiceConnection {
        override fun onServiceConnected(name: ComponentName?, service: IBinder?) {
          connected.complete(Unit)
        }

        override fun onServiceDisconnected(name: ComponentName?) = Unit

        override fun onNullBinding(name: ComponentName?) {
          connected.complete(Unit)
        }
      }
    val intent = Intent().setClassName(IsmouApps.HUB_PACKAGE, SERVICE)
    val bound =
      context.bindService(intent, connection, Context.BIND_AUTO_CREATE or Context.BIND_INCLUDE_CAPABILITIES)
    try {
      // An Ismou app without the service is asked all the same.
      if (bound) withTimeoutOrNull(CONNECT_TIMEOUT_MS) { connected.await() }
      return request()
    } finally {
      // Due even when the binding failed.
      context.unbindService(connection)
    }
  }
}
