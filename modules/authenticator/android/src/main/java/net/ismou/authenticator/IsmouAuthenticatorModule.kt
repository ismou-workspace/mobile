package net.ismou.authenticator

import android.accounts.AccountManager
import android.content.Context
import android.content.Intent
import android.os.Bundle
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import net.ismou.core.IsmouAccounts
import net.ismou.core.IsmouApps
import net.ismou.core.SyncStatus
import net.ismou.core.TokenScope

/** What only the Ismou app does with the device account: signing in and out, and sending people back (`src/index.ts`). */
class IsmouAuthenticatorModule : Module() {
  private val context: Context
    get() = appContext.reactContext?.applicationContext ?: throw CodedException("NO_CONTEXT", "No Android context.", null)

  override fun definition() =
    ModuleDefinition {
      Name("IsmouAuthenticator")

      Events(RETURN_TO_CHANGED)

      // Started again by another Ismou app: the app it asks to come back to may be a new one.
      OnNewIntent { intent ->
        appContext.currentActivity?.intent = intent
        sendEvent(RETURN_TO_CHANGED, mapOf("returnTo" to returnToOf(intent)))
      }

      AsyncFunction("getReturnTo") { returnToOf(appContext.currentActivity?.intent) }

      AsyncFunction("signIn") Coroutine { server: String ->
        val activity = appContext.currentActivity ?: throw CodedException("NO_ACTIVITY", "No activity to sign in from.", null)
        val options = Bundle().apply { putString(IsmouAccounts.KEY_SERVER, normalized(server)) }
        withContext(Dispatchers.IO) {
          try {
            AccountManager.get(context).addAccount(IsmouAccounts.ACCOUNT_TYPE, null, null, options, activity, null, null).result
          } catch (cancelled: android.accounts.OperationCanceledException) {
            throw CodedException("CANCELLED", "Signing in was cancelled.", cancelled)
          } catch (failure: Exception) {
            throw CodedException("SIGN_IN_FAILED", failure.message, failure)
          }
        }
      }

      AsyncFunction("signOut") Coroutine { ->
        val account = IsmouAccounts.find(context)
        if (account != null) {
          val accounts = AccountManager.get(context)
          withContext(Dispatchers.IO) {
            // Revoke the grant first: a device that loses its account must not keep a way in.
            runCatching {
              accounts.getPassword(account)?.let { OAuthClient(IsmouAccounts.serverOf(context, account)).revoke(it) }
            }
            accounts.removeAccountExplicitly(account)
            SyncStatus.clear(context)
          }
        }
      }

      // Whether the account's sign-in still holds: `false` once the core revoked it.
      AsyncFunction("checkSession") Coroutine { ->
        val account = IsmouAccounts.find(context) ?: throw CodedException("SIGNED_OUT", "No Ismou account.", null)
        withContext(Dispatchers.IO) {
          try {
            Tokens.accessToken(context, account, TokenScope.ACCOUNT)
            true
          } catch (gone: InvalidGrantException) {
            false
          } catch (failure: Exception) {
            throw CodedException("UNREACHABLE", failure.message, failure)
          }
        }
      }

      // Back to the app that asked for the Ismou app, and out of the way.
      AsyncFunction("returnToApp") { packageName: String ->
        val activity = appContext.currentActivity ?: throw CodedException("NO_ACTIVITY", "No activity.", null)
        if (packageName !in IsmouApps.APP_PACKAGES) throw CodedException("NOT_ALLOWED", "$packageName is not an Ismou app.", null)
        val launch =
          context.packageManager.getLaunchIntentForPackage(packageName)
            ?: throw CodedException("NOT_INSTALLED", "$packageName is not installed.", null)
        activity.startActivity(launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        activity.finishAndRemoveTask()
      }
    }

  /** The app an Ismou app asked to come back to, if it is one of ours. */
  private fun returnToOf(intent: Intent?): String? =
    intent?.getStringExtra(IsmouApps.EXTRA_RETURN_TO)?.takeIf { it in IsmouApps.APP_PACKAGES }

  /** `ismou.example.org` → `https://ismou.example.org`. */
  private fun normalized(address: String): String {
    val trimmed = address.trim().trimEnd('/')
    return if (trimmed.contains("://")) trimmed else "https://$trimmed"
  }

  companion object {
    private const val RETURN_TO_CHANGED = "onReturnToChanged"
  }
}
