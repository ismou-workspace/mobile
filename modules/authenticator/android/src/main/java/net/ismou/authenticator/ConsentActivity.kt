package net.ismou.authenticator

import android.accounts.Account
import android.accounts.AccountManager
import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.util.Log
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.MainScope
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import net.ismou.core.ConsentPlan
import net.ismou.core.IsmouAccounts
import net.ismou.core.IsmouApps
import net.ismou.core.TokenScope

/**
 * The consent for a permission an app needs, with no screen of the Ismou app in between: the app
 * sends the person here (`openIsmou(scope)`), this goes straight to the core's consent page in the
 * browser (`SignInActivity`, through `updateCredentials`), and brings the app back once that is done
 * (allowed, cancelled or failed). Transparent and out of Recents: the person sees the browser only.
 *
 * Without an account it is the first sign-in: the Ismou app's own screen takes over, which asks for
 * the scope too.
 */
class ConsentActivity : Activity() {
  private val scope = MainScope()

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val returnTo = ConsentPlan.returnTo(intent.getStringExtra(IsmouApps.EXTRA_RETURN_TO))
    // Recreated without its state: the consent is not running here any more; give the app back.
    if (savedInstanceState != null) return back(returnTo)
    val asked = ConsentPlan.scopeOf(intent.getStringExtra(IsmouApps.EXTRA_SCOPE))
    val account = IsmouAccounts.find(this)
    val granted = account?.let { IsmouAccounts.grantedOf(this, it) }.orEmpty()
    when (val decision = ConsentPlan.decide(account != null, granted, asked)) {
      ConsentPlan.Decision.SignIn -> signIn(returnTo, asked)
      ConsentPlan.Decision.AlreadyGranted -> back(returnTo)
      is ConsentPlan.Decision.Authorize ->
        if (account != null) authorize(account, decision.scope, returnTo) else signIn(returnTo, decision.scope)
    }
  }

  override fun onDestroy() {
    scope.cancel()
    super.onDestroy()
  }

  /** The first sign-in, in the Ismou app's own main activity, which takes the request over. */
  private fun signIn(returnTo: String?, asked: TokenScope?) {
    val main = packageManager.getLaunchIntentForPackage(packageName)
    if (main == null) return back(returnTo)
    if (returnTo != null) main.putExtra(IsmouApps.EXTRA_RETURN_TO, returnTo)
    if (asked != null) main.putExtra(IsmouApps.EXTRA_SCOPE, asked.authTokenType)
    startActivity(main)
    finishAndRemoveTask()
  }

  /**
   * Asks the core for [asked] on top of what the account granted: the browser opens (`SignInActivity`),
   * and the answer, whatever it is, is the end of this consent.
   */
  private fun authorize(account: Account, asked: TokenScope, returnTo: String?) {
    scope.launch {
      withContext(Dispatchers.IO) {
        try {
          AccountManager.get(this@ConsentActivity)
            .updateCredentials(account, asked.authTokenType, Bundle(), this@ConsentActivity, null, null)
            .result
        } catch (failure: Exception) {
          // Cancelled or failed: the app asks again, and shows its own card after that.
          Log.i(TAG, "No consent for ${asked.authTokenType}: ${failure.message}")
        }
      }
      back(returnTo)
    }
  }

  /** Back to the app that asked, when it is an Ismou app, and out of the way. */
  private fun back(returnTo: String?) {
    startReturnTo(returnTo)
    finishAndRemoveTask()
  }

  companion object {
    private const val TAG = "IsmouConsent"
  }
}

/**
 * Starts the launch intent of the Ismou app [packageName] (only an allow-listed one), so its task
 * comes to the front. False when it is not one, or not installed.
 */
internal fun Activity.startReturnTo(packageName: String?): Boolean {
  val target = ConsentPlan.returnTo(packageName) ?: return false
  val launch = packageManager.getLaunchIntentForPackage(target) ?: return false
  startActivity(launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP))
  return true
}
