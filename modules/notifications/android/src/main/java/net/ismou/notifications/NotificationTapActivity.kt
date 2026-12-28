package net.ismou.notifications

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

/** A tap on a notification: read, then where it leads. Shows nothing of its own. */
class NotificationTapActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val context = applicationContext
    intent.getStringExtra(EXTRA_ID)?.let { id ->
      marking.launch { runCatching { NotificationCheck.markRead(context, id) } }
    }
    intent.getStringExtra(EXTRA_URL)?.let { url -> open(url, intent.getStringExtra(EXTRA_APP)) }
    finish()
  }

  private fun open(url: String, appId: String?) {
    if (appId == ARTEMIS && start(Uri.parse(NotificationLinks.inArtemis(url)), "net.ismou.artemis")) return
    start(Uri.parse(url), null)
  }

  private fun start(address: Uri, app: String?): Boolean =
    runCatching {
      startActivity(Intent(Intent.ACTION_VIEW, address).setPackage(app).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }.isSuccess

  companion object {
    const val EXTRA_ID = "net.ismou.notification.ID"
    const val EXTRA_APP = "net.ismou.notification.APP"
    const val EXTRA_URL = "net.ismou.notification.URL"
    private const val ARTEMIS = "artemis"

    /** Outlives the screen, which closes at once. */
    private val marking = CoroutineScope(SupervisorJob() + Dispatchers.IO)
  }
}
