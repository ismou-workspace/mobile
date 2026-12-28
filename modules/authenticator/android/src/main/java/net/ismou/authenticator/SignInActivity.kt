package net.ismou.authenticator

import android.accounts.Account
import android.accounts.AccountAuthenticatorResponse
import android.accounts.AccountManager
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.util.Log
import androidx.browser.customtabs.CustomTabsIntent
import net.ismou.core.DeviceName
import net.ismou.core.IsmouAccounts
import net.ismou.core.IsmouApps
import net.ismou.core.Permissions
import net.ismou.core.SyncStatus
import net.ismou.core.TokenScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.MainScope
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/**
 * Signs the device in to an Ismou: opens the core's sign-in page in a custom tab, and turns the
 * code it sends back into the device account. The Ismou app runs it; the browser comes back to
 * that app's own address ([RedirectActivity]).
 */
class SignInActivity : Activity() {
  private val scope = MainScope()
  private var response: AccountAuthenticatorResponse? = null
  private var pending: PendingSignIn? = null
  private var browserOpened = false
  private var result: Bundle? = null

  /** Why signing in failed, for the app that asked. */
  private var failure: String? = null

  private val redirectUri get() = "$packageName:/oauth"

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    response = intent.parcelable(AccountManager.KEY_ACCOUNT_AUTHENTICATOR_RESPONSE)
    response?.onRequestContinued()
    if (savedInstanceState != null) {
      pending = savedInstanceState.pendingSignIn()
      browserOpened = savedInstanceState.getBoolean(STATE_BROWSER_OPENED)
      return
    }
    val server = intent.getStringExtra(EXTRA_SERVER)
    if (server.isNullOrBlank()) fail(IllegalArgumentException("No address of an Ismou.")) else begin(server)
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    intent.data?.let(::complete)
  }

  override fun onResume() {
    super.onResume()
    // Back from the browser with no answer: the tab was closed.
    if (browserOpened && pending != null && intent.data == null && !completing) cancel()
  }

  override fun onSaveInstanceState(outState: Bundle) {
    super.onSaveInstanceState(outState)
    pending?.let { outState.putPendingSignIn(it) }
    outState.putBoolean(STATE_BROWSER_OPENED, browserOpened)
  }

  override fun finish() {
    val response = response
    if (response != null) {
      result?.let(response::onResult)
        ?: failure?.let { response.onError(AccountManager.ERROR_CODE_BAD_REQUEST, it) }
        ?: response.onError(AccountManager.ERROR_CODE_CANCELED, "Signing in was cancelled.")
      this.response = null
    }
    setResult(if (result != null) RESULT_OK else RESULT_CANCELED)
    super.finish()
  }

  override fun onDestroy() {
    scope.cancel()
    super.onDestroy()
  }

  private var completing = false

  /**
   * Starts the sign-in for the account's granted permissions and the one the app asked for
   * ([EXTRA_SCOPE]): what the account allowed before stays allowed, and the core shows only the new.
   */
  private fun begin(server: String) {
    val existing = existingAccount()
    val granted = existing?.let { IsmouAccounts.grantedOf(this, it) }.orEmpty()
    val asked = intent.getStringExtra(EXTRA_SCOPE)?.let(TokenScope::fromAuthTokenType)?.permissions.orEmpty()
    val requested = Permissions.authorizationScope(granted, asked)
    scope.launch {
      try {
        val device = DeviceName.of(this@SignInActivity)
        val started = withContext(Dispatchers.IO) { OAuthClient(server).begin(redirectUri, requested, device) }
        pending = started
        browserOpened = true
        CustomTabsIntent.Builder().build().launchUrl(this@SignInActivity, started.authorizationUrl)
      } catch (error: Exception) {
        fail(error)
      }
    }
  }

  private fun complete(answer: Uri) {
    val started = pending ?: return cancel()
    completing = true
    val error = answer.getQueryParameter("error")
    val code = answer.getQueryParameter("code")
    if (error != null || code == null || answer.getQueryParameter("state") != started.state) {
      return fail(IllegalStateException(error ?: "The answer of the core is not ours."))
    }
    scope.launch {
      try {
        val account =
          withContext(Dispatchers.IO) {
            val tokens = OAuthClient(started.server).exchange(code, redirectUri, started.verifier)
            save(started.server, tokens, started.scope, existingAccount())
          }
        result =
          Bundle().apply {
            putString(AccountManager.KEY_ACCOUNT_NAME, account.name)
            putString(AccountManager.KEY_ACCOUNT_TYPE, account.type)
          }
        finish()
      } catch (failure: Exception) {
        fail(failure)
      }
    }
  }

  /** The device account this sign-in is for, when one is signed in already (sign in again, or allow). */
  private fun existingAccount(): Account? = intent.parcelable<Account>(EXTRA_ACCOUNT)

  /**
   * Makes [tokens] the device account; another account signed in before is replaced, unless this
   * sign-in was for [expected]: then it must be the same person. [scope] is what was asked for, now
   * granted with what was before.
   */
  private fun save(server: String, tokens: TokenResponse, scope: String, expected: Account?): Account {
    val refreshToken = tokens.refreshToken ?: throw IllegalStateException("The core gave no refresh token.")
    val claims = tokens.idToken?.let(OAuthClient::claimsOf) ?: throw IllegalStateException("No ID token.")
    if (expected != null && IsmouAccounts.accountIdOf(this, expected) != claims.getString("sub")) {
      throw IllegalStateException("This phone's Ismou account is ${expected.name}: sign in with it.")
    }
    val name = claims.optString("email").ifEmpty { claims.getString("sub") }
    val account = Account(name, IsmouAccounts.ACCOUNT_TYPE)
    val accounts = AccountManager.get(this)
    for (other in accounts.getAccountsByType(IsmouAccounts.ACCOUNT_TYPE)) {
      if (other != account) accounts.removeAccountExplicitly(other)
    }
    val userData =
      Bundle().apply {
        putString(IsmouAccounts.KEY_SERVER, server)
        putString(IsmouAccounts.KEY_ACCOUNT_ID, claims.getString("sub"))
        putString(IsmouAccounts.KEY_DISPLAY_NAME, claims.optString("name").ifEmpty { name })
        putString(IsmouAccounts.KEY_GRANTED, Permissions.permissionsOf(scope).joinToString(" "))
      }
    if (!accounts.addAccountExplicitly(account, refreshToken, userData)) {
      // Signed in again: same account, new grant.
      accounts.setPassword(account, refreshToken)
      for (key in userData.keySet()) accounts.setUserData(account, key, userData.getString(key))
    }
    // Calendar and Contacts sync on their own from now on, whichever app signed in.
    SyncStatus.enableAll(account)
    return account
  }

  private fun fail(error: Exception) {
    Log.w(TAG, "Sign-in failed", error)
    failure = error.message ?: getString(R.string.ismou_sign_in_failed)
    result = null
    finish()
  }

  private fun cancel() {
    result = null
    finish()
  }

  companion object {
    private const val TAG = "IsmouSignIn"
    private const val EXTRA_SERVER = "net.ismou.account.SERVER"

    /** The account the sign-in is for, when one is signed in already. */
    private const val EXTRA_ACCOUNT = "net.ismou.account.ACCOUNT"

    /** The [TokenScope] (its `authTokenType`) the sign-in grants on top of what was granted. */
    private const val EXTRA_SCOPE = IsmouApps.EXTRA_SCOPE
    private const val STATE_BROWSER_OPENED = "browserOpened"
    private const val STATE_SERVER = "server"
    private const val STATE_URL = "url"
    private const val STATE_STATE = "state"
    private const val STATE_VERIFIER = "verifier"
    private const val STATE_SCOPE = "scope"

    /**
     * A sign-in: for [account] (signing in again at its Ismou, keeping what it granted) and, when
     * [authTokenType] names a scope, the permissions of that scope too.
     */
    fun intent(
      context: Context,
      response: AccountAuthenticatorResponse?,
      server: String?,
      account: Account?,
      authTokenType: String? = null,
    ) =
      Intent(context, SignInActivity::class.java).apply {
        putExtra(AccountManager.KEY_ACCOUNT_AUTHENTICATOR_RESPONSE, response)
        putExtra(EXTRA_SERVER, server ?: account?.let { IsmouAccounts.serverOf(context, it) })
        putExtra(EXTRA_ACCOUNT, account)
        putExtra(EXTRA_SCOPE, authTokenType)
      }

    private fun Bundle.putPendingSignIn(pending: PendingSignIn) {
      putString(STATE_SERVER, pending.server)
      putString(STATE_URL, pending.authorizationUrl.toString())
      putString(STATE_STATE, pending.state)
      putString(STATE_VERIFIER, pending.verifier)
      putString(STATE_SCOPE, pending.scope)
    }

    private fun Bundle.pendingSignIn(): PendingSignIn? {
      val server = getString(STATE_SERVER) ?: return null
      return PendingSignIn(
        server,
        Uri.parse(getString(STATE_URL)),
        getString(STATE_STATE) ?: return null,
        getString(STATE_VERIFIER) ?: return null,
        getString(STATE_SCOPE) ?: return null,
      )
    }

    @Suppress("DEPRECATION")
    private inline fun <reified T : android.os.Parcelable> Intent.parcelable(key: String): T? =
      if (android.os.Build.VERSION.SDK_INT >= 33) getParcelableExtra(key, T::class.java) else getParcelableExtra(key)
  }
}

/** Where the browser comes back: hands the answer to the sign-in under way, and closes. */
class RedirectActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    startActivity(
      Intent(this, SignInActivity::class.java)
        .setData(intent.data)
        .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP),
    )
    finish()
  }
}
