package net.ismou.account

import android.accounts.Account
import android.accounts.AccountManager
import android.accounts.OnAccountsUpdateListener
import android.content.Context
import android.content.Intent
import android.os.Handler
import android.os.Looper
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import net.ismou.core.AccountTokens
import net.ismou.core.AppSessionException
import net.ismou.core.IsmouAccounts
import net.ismou.core.IsmouApps
import net.ismou.core.SignInRequiredException
import net.ismou.core.TokenScope

/**
 * The device's Ismou account, to the JavaScript of an Ismou app (`src/index.ts`): who it is, a
 * token for the app's scope, and the way to the Ismou app, which alone signs it in and out.
 */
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

      AsyncFunction("isIsmouInstalled") { context.packageManager.getLaunchIntentForPackage(IsmouApps.HUB_PACKAGE) != null }

      AsyncFunction("getInstalledApps") {
        IsmouApps.PACKAGES.filterValues { context.packageManager.getLaunchIntentForPackage(it) != null }.keys.toList()
      }

      AsyncFunction("openApp") { name: String ->
        val launch =
          IsmouApps.PACKAGES[name]?.let(context.packageManager::getLaunchIntentForPackage)
            ?: throw CodedException("NOT_INSTALLED", "The app $name is not installed.", null)
        context.startActivity(launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      }

      // Opens the Ismou app, which comes back to this one once done. With [scope] (the permission this
      // app needs, its `authTokenType`) the consent starts directly, in the browser: no screen of the
      // Ismou app in between. Without one, the Ismou app's main screen opens (the sign-in again).
      AsyncFunction("openIsmou") { scope: String? ->
        val launch =
          context.packageManager.getLaunchIntentForPackage(IsmouApps.HUB_PACKAGE)
            ?: throw CodedException("NOT_INSTALLED", "The Ismou app is not installed.", null)
        val intent =
          if (scope == null) {
            launch
          } else {
            Intent(IsmouApps.ACTION_CONSENT).setClassName(IsmouApps.HUB_PACKAGE, IsmouApps.CONSENT_ACTIVITY)
          }
        intent.putExtra(IsmouApps.EXTRA_RETURN_TO, context.packageName)
        if (scope != null) intent.putExtra(IsmouApps.EXTRA_SCOPE, scope)
        context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      }

      AsyncFunction("getAccessToken") Coroutine { scope: String ->
        val tokenScope = TokenScope.fromAuthTokenType(scope) ?: throw CodedException("BAD_SCOPE", "No scope $scope.", null)
        val account = IsmouAccounts.find(context) ?: throw CodedException("SIGNED_OUT", "No Ismou account.", null)
        try {
          AccountTokens(context, tokenScope).accessToken(account)
        } catch (required: SignInRequiredException) {
          throw CodedException("SIGN_IN_REQUIRED", required.message, required)
        } catch (unavailable: AppSessionException) {
          throw CodedException(unavailable.code, unavailable.reason, unavailable)
        }
      }

      AsyncFunction("getAppUrl") { appId: String ->
        IsmouAccounts.find(context)?.let { IsmouAccounts.appUrlOf(context, it, appId) }
      }

      AsyncFunction("invalidateAccessToken") { token: String ->
        IsmouAccounts.forgetToken(context, token)
      }
    }

  private fun describe(): Map<String, Any?>? {
    val account: Account = IsmouAccounts.find(context) ?: return null
    return mapOf(
      "name" to account.name,
      "server" to accounts.getUserData(account, IsmouAccounts.KEY_SERVER),
      "accountId" to accounts.getUserData(account, IsmouAccounts.KEY_ACCOUNT_ID),
      "displayName" to accounts.getUserData(account, IsmouAccounts.KEY_DISPLAY_NAME),
      // What the account allowed so far: the Ismou app compares it with what an app asks.
      "granted" to IsmouAccounts.grantedOf(context, account),
    )
  }

  companion object {
    private const val ACCOUNT_CHANGED = "onAccountChanged"
  }
}
