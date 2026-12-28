package net.ismou.core

import android.accounts.AccountManager
import android.content.Context
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.IOException
import java.util.UUID

/**
 * What Contacts' own API holds of this phone's synchronisation (`/api/phone-syncs/:deviceId`).
 * Best effort: a report that fails is dropped, the next one says the same. Never call it on the
 * main thread.
 */
object PhoneSync {
  private const val APP_ID = "contacts"

  /** Replaces what Contacts holds of this phone with [body] (a `PhoneSyncReport`). */
  suspend fun report(context: Context, body: JSONObject) {
    val account = IsmouAccounts.find(context) ?: return
    val accounts = AccountManager.get(context)
    val deviceId =
      accounts.getUserData(account, IsmouAccounts.KEY_PHONE_SYNC)
        ?: UUID.randomUUID().toString().also { accounts.setUserData(account, IsmouAccounts.KEY_PHONE_SYNC, it) }
    send(context, deviceId) { put(body.toString().toRequestBody("application/json".toMediaType())) }
  }

  /** Before signing out: the phone leaves Contacts' list, if it ever reported. */
  suspend fun forget(context: Context) {
    val account = IsmouAccounts.find(context) ?: return
    val deviceId = AccountManager.get(context).getUserData(account, IsmouAccounts.KEY_PHONE_SYNC) ?: return
    send(context, deviceId) { delete() }
  }

  private suspend fun send(context: Context, deviceId: String, build: Request.Builder.() -> Unit) {
    val account = IsmouAccounts.find(context) ?: return
    try {
      val tokens = AccountTokens(context, TokenScope.CONTACTS_APP)
      val token = tokens.accessToken(account, notify = false)
      // Known once a session was opened there, which minting the token just did.
      val app = IsmouAccounts.appUrlOf(context, account, APP_ID) ?: return
      val request =
        Request.Builder()
          .apply(build)
          .url("${app.trimEnd('/')}/api/phone-syncs/$deviceId")
          .header("Authorization", "Bearer $token")
          .build()
      CoreApi.sharedClient.newCall(request).execute().use { response ->
        if (response.code == 401) tokens.invalidate(token)
      }
    } catch (failure: IOException) {
      android.util.Log.w("PhoneSync", "The report didn't reach Contacts: ${failure.message}")
    } catch (failure: SignInRequiredException) {
      android.util.Log.w("PhoneSync", "No session at Contacts: ${failure.message}")
    } catch (failure: AppSessionException) {
      android.util.Log.w("PhoneSync", "No session at Contacts: ${failure.reason}")
    }
  }
}
