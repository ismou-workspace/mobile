package net.ismou.notifications

import android.accounts.AccountManager
import android.accounts.OnAccountsUpdateListener
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.runInterruptible
import net.ismou.core.CoreApi
import net.ismou.core.IsmouAccounts
import net.ismou.core.SignInRequiredException
import net.ismou.core.TokenScope
import java.util.concurrent.TimeUnit

/**
 * "Right away": holds the core's stream of changes open and looks at each notification it
 * announces. It stops when the account is gone or its sign-in no longer holds.
 */
class LiveNotificationsService : Service() {
  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
  private var listening: Job? = null

  private val accountGone =
    OnAccountsUpdateListener { if (IsmouAccounts.find(this) == null) stopSelf() }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    val notification = connected()
    if (Build.VERSION.SDK_INT >= 34) {
      startForeground(ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
    } else {
      startForeground(ID, notification)
    }
    AccountManager.get(this).addOnAccountsUpdatedListener(accountGone, Handler(Looper.getMainLooper()), false)
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (listening?.isActive != true) listening = scope.launch { listen() }
    return START_STICKY
  }

  override fun onDestroy() {
    AccountManager.get(this).removeOnAccountsUpdatedListener(accountGone)
    scope.cancel()
    super.onDestroy()
  }

  private suspend fun CoroutineScope.listen() {
    val backoff = Backoff()
    // The stream speaks at least every half minute: silent longer, the connection is dead.
    val http = CoreApi.sharedClient.newBuilder().readTimeout(90, TimeUnit.SECONDS).build()
    while (isActive) {
      val account = IsmouAccounts.find(applicationContext) ?: return stopSelf()
      try {
        val server = IsmouAccounts.serverOf(applicationContext, account)
        val api = CoreApi(server, account, net.ismou.core.AccountTokens(applicationContext, TokenScope.ACCOUNT), http)
        api.execute { url(api.url("changes")).header("Accept", "text/event-stream") }.use { response ->
          if (response.code == 401) throw SignInRequiredException("The stream refused the account.")
          if (!response.isSuccessful) throw api.errorOf(response.code, "")
          // What came while there was no connection.
          NotificationCheck.run(applicationContext)
          val source = response.body?.source() ?: return@use
          backoff.reset()
          while (isActive) {
            val line = runInterruptible { source.readUtf8Line() } ?: break
            if (line == "event: notification" || line == "event: reset") {
              NotificationCheck.run(applicationContext)
            }
          }
        }
      } catch (required: SignInRequiredException) {
        NotificationStore(applicationContext).checked("sign-in-required")
        return stopSelf()
      } catch (failed: Exception) {
        if (!isActive) return
      }
      delay(backoff.next())
    }
  }

  private fun connected(): Notification {
    getSystemService(NotificationManager::class.java)
      .createNotificationChannel(
        NotificationChannel(CHANNEL, getString(R.string.ismou_live_channel), NotificationManager.IMPORTANCE_MIN),
      )
    return Notification
      .Builder(this, CHANNEL)
      .setSmallIcon(R.drawable.ismou_notification)
      .setContentTitle(getString(R.string.ismou_live_title))
      .setContentText(getString(R.string.ismou_live_text))
      .setOngoing(true)
      .build()
  }

  companion object {
    private const val CHANNEL = "ismou-live"
    private const val ID = 2

    fun start(context: Context) {
      context.startForegroundService(Intent(context, LiveNotificationsService::class.java))
    }

    fun stop(context: Context) {
      context.stopService(Intent(context, LiveNotificationsService::class.java))
    }
  }
}
