package net.ismou.notifications

import android.content.Context
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import net.ismou.core.CoreApi
import net.ismou.core.IsmouAccounts
import net.ismou.core.SignInRequiredException
import net.ismou.core.TokenScope
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject

/** One look at the account's notifications, whoever asked for it: one at a time. */
object NotificationCheck {
  private val one = Mutex()

  suspend fun run(context: Context) =
    one.withLock {
      val store = NotificationStore(context)
      val account = IsmouAccounts.find(context)
      if (!store.enabled || account == null) return@withLock
      val api = CoreApi.forDeviceAccount(context, TokenScope.ACCOUNT) ?: return@withLock
      try {
        val answer = api.json { url(api.url("notifications")) } ?: JSONObject()
        val plan = NotificationPlan.of(NotificationAnswer.parse(answer), store.shown)
        NotificationPoster(context).apply(plan, IsmouAccounts.serverOf(context, account))
        store.shown = plan.state
        store.checked(null)
      } catch (required: SignInRequiredException) {
        store.checked("sign-in-required")
      } catch (failed: Exception) {
        store.checked("unreachable")
      }
    }

  /** Says the person opened one: read everywhere. */
  suspend fun markRead(context: Context, id: String) {
    val api = CoreApi.forDeviceAccount(context, TokenScope.ACCOUNT) ?: return
    val body = JSONObject().put("ids", JSONArray(listOf(id))).toString()
    api.json {
      url(api.url("notifications", "read"))
      post(body.toRequestBody("application/json".toMediaType()))
    }
  }
}
