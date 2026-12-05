package net.ismou.account

import android.accounts.Account
import android.accounts.AccountAuthenticatorResponse
import android.accounts.AccountManager
import android.app.Activity
import android.app.AlertDialog
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.text.InputType
import android.util.Log
import android.widget.EditText
import android.widget.Toast
import androidx.browser.customtabs.CustomTabsIntent
import net.ismou.core.IsmouAccounts
import net.ismou.core.SyncStatus
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.MainScope
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/**
 * Signs the device in to an Ismou: asks for its address if no one gave it, opens the core's
 * sign-in page in a custom tab, and turns the code it sends back into the device account.
 *
 * It runs in the app whose authenticator Android chose, whichever Ismou app asked; the browser
 * comes back to that app's own address ([RedirectActivity]).
 */
class SignInActivity : Activity() {
  private val scope = MainScope()
  private var response: AccountAuthenticatorResponse? = null
  private var pending: PendingSignIn? = null
  private var browserOpened = false
  private var result: Bundle? = null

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
    if (server.isNullOrBlank()) askForServer() else begin(server)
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

  private fun askForServer() {
    val field =
      EditText(this).apply {
        inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_URI
        hint = "https://ismou.example.org"
      }
    AlertDialog.Builder(this)
      .setTitle(R.string.ismou_server_title)
      .setView(field)
      .setPositiveButton(R.string.ismou_server_continue) { _, _ -> begin(normalized(field.text.toString())) }
      .setNegativeButton(android.R.string.cancel) { _, _ -> cancel() }
      .setOnCancelListener { cancel() }
      .show()
  }

  private fun begin(server: String) {
    scope.launch {
      try {
        val started = withContext(Dispatchers.IO) { OAuthClient(server).begin(redirectUri) }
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
            save(started.server, tokens)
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

  /** Makes [tokens] the device account; another account signed in before is replaced. */
  private fun save(server: String, tokens: TokenResponse): Account {
    val refreshToken = tokens.refreshToken ?: throw IllegalStateException("The core gave no refresh token.")
    val claims = tokens.idToken?.let(OAuthClient::claimsOf) ?: throw IllegalStateException("No ID token.")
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
    Toast.makeText(this, R.string.ismou_sign_in_failed, Toast.LENGTH_LONG).show()
    cancel()
  }

  private fun cancel() {
    result = null
    finish()
  }

  companion object {
    private const val TAG = "IsmouSignIn"
    private const val EXTRA_SERVER = "net.ismou.account.SERVER"
    private const val STATE_BROWSER_OPENED = "browserOpened"
    private const val STATE_SERVER = "server"
    private const val STATE_URL = "url"
    private const val STATE_STATE = "state"
    private const val STATE_VERIFIER = "verifier"

    fun intent(context: Context, response: AccountAuthenticatorResponse?, server: String?, account: Account?) =
      Intent(context, SignInActivity::class.java).apply {
        putExtra(AccountManager.KEY_ACCOUNT_AUTHENTICATOR_RESPONSE, response)
        putExtra(EXTRA_SERVER, server ?: account?.let { IsmouAccounts.serverOf(context, it) })
      }

    /** `ismou.example.org` → `https://ismou.example.org`. */
    fun normalized(address: String): String {
      val trimmed = address.trim().trimEnd('/')
      return if (trimmed.contains("://")) trimmed else "https://$trimmed"
    }

    private fun Bundle.putPendingSignIn(pending: PendingSignIn) {
      putString(STATE_SERVER, pending.server)
      putString(STATE_URL, pending.authorizationUrl.toString())
      putString(STATE_STATE, pending.state)
      putString(STATE_VERIFIER, pending.verifier)
    }

    private fun Bundle.pendingSignIn(): PendingSignIn? {
      val server = getString(STATE_SERVER) ?: return null
      return PendingSignIn(
        server,
        Uri.parse(getString(STATE_URL)),
        getString(STATE_STATE) ?: return null,
        getString(STATE_VERIFIER) ?: return null,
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
