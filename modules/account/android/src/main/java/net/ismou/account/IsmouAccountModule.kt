package net.ismou.account

import android.accounts.Account
import android.accounts.AccountManager
import android.accounts.OnAccountsUpdateListener
import android.content.Context
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import net.ismou.core.AccountTokens
import net.ismou.core.AppTokenException
import net.ismou.core.IsmouAccounts
import net.ismou.core.SignInRequiredException
import net.ismou.core.SyncStatus
import net.ismou.core.TokenScope
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** The device's Ismou account, to the JavaScript of an Ismou app (`src/index.ts`). */
class IsmouAccountModule : Module() {
  private val context: Context
    get() = appContext.reactContext?.applicationContext ?: throw CodedException("NO_CONTEXT", "No Android context.", null)

  private val accounts get() = AccountManager.get(context)

  private val listener = OnAccountsUpdateListener { sendEvent(ACCOUNT_CHANGED, mapOf("account" to describe())) }

  override fun definition() =
    ModuleDefinition {
      Name("IsmouAccount")

      Events(ACCOUNT_CHANGED)

      OnStartObserving(ACCOUNT_CHANGED) {
        accounts.addOnAccountsUpdatedListener(listener, Handler(Looper.getMainLooper()), false)
      }

      OnStopObserving(ACCOUNT_CHANGED) { accounts.removeOnAccountsUpdatedListener(listener) }

      AsyncFunction("getAccount") { describe() }

      AsyncFunction("signIn") Coroutine { server: String? ->
        val activity = appContext.currentActivity ?: throw CodedException("NO_ACTIVITY", "No activity to sign in from.", null)
        val options = Bundle().apply { server?.let { putString(IsmouAccounts.KEY_SERVER, SignInActivity.normalized(it)) } }
        withContext(Dispatchers.IO) {
          try {
            accounts.addAccount(IsmouAccounts.ACCOUNT_TYPE, null, null, options, activity, null, null).result
          } catch (cancelled: android.accounts.OperationCanceledException) {
            throw CodedException("CANCELLED", "Signing in was cancelled.", cancelled)
          } catch (failure: Exception) {
            throw CodedException("SIGN_IN_FAILED", failure.message, failure)
          }
        }
        describe()
      }

      AsyncFunction("signOut") Coroutine { ->
        val account = IsmouAccounts.find(context)
        if (account != null) {
          withContext(Dispatchers.IO) {
            // Revoke the grant first: a device that loses its account must not keep a way in.
            runCatching {
              accounts.getPassword(account)?.let { OAuthClient(IsmouAccounts.serverOf(context, account)).revoke(it) }
            }
            accounts.removeAccount(account, appContext.currentActivity, null, null).result
            SyncStatus.clear(context)
          }
        }
      }

      AsyncFunction("getAccessToken") Coroutine { scope: String ->
        val tokenScope = TokenScope.fromAuthTokenType(scope) ?: throw CodedException("BAD_SCOPE", "No scope $scope.", null)
        val account = IsmouAccounts.find(context) ?: throw CodedException("SIGNED_OUT", "No Ismou account.", null)
        try {
          AccountTokens(context, tokenScope).accessToken(account)
        } catch (required: SignInRequiredException) {
          throw CodedException("SIGN_IN_REQUIRED", required.message, required)
        } catch (unavailable: AppTokenException) {
          throw CodedException(unavailable.code, unavailable.reason, unavailable)
        }
      }

      AsyncFunction("getAppUrl") { appId: String ->
        IsmouAccounts.find(context)?.let { IsmouAccounts.appUrlOf(context, it, appId) }
      }

      AsyncFunction("invalidateAccessToken") { token: String ->
        accounts.invalidateAuthToken(IsmouAccounts.ACCOUNT_TYPE, token)
      }
    }

  private fun describe(): Map<String, Any?>? {
    val account: Account = IsmouAccounts.find(context) ?: return null
    return mapOf(
      "name" to account.name,
      "server" to accounts.getUserData(account, IsmouAccounts.KEY_SERVER),
      "accountId" to accounts.getUserData(account, IsmouAccounts.KEY_ACCOUNT_ID),
      "displayName" to accounts.getUserData(account, IsmouAccounts.KEY_DISPLAY_NAME),
    )
  }

  companion object {
    private const val ACCOUNT_CHANGED = "onAccountChanged"
  }
}
