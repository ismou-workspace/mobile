package net.ismou.pass.autofill

import android.accounts.Account
import android.accounts.AccountManager
import android.accounts.AuthenticatorException
import android.accounts.OperationCanceledException
import android.content.Context
import net.ismou.core.AccountTokens
import net.ismou.core.IsmouAccounts
import net.ismou.core.SignInRequiredException
import net.ismou.core.TokenScope
import net.ismou.core.AppSessionException

/**
 * The Pass vault of the device's Ismou account, installed in this process from the account itself.
 * The autofill services run in the app's process with no screen open, so they can't wait for the
 * app's JavaScript to install the vault: they call [ensureInstalled], which reads what they need from
 * the account (its address for Pass, the Pass session's bearer) and touches no network.
 */
object PassAccount {
  /** The core's id of the Pass app: its address in the account's user data, and its token scope. */
  const val APP_ID = "pass"

  /** The account and address the installed vault was made for. */
  private var installedFor: String? = null

  /**
   * Installs the vault for the signed-in account, once per account and address. When no account is
   * signed in the vault is forgotten (its key, its cache): a sign-out in the Ismou app ends it here.
   * True when the vault is installed for the account afterwards.
   */
  @Synchronized
  fun ensureInstalled(context: Context): Boolean {
    val account = IsmouAccounts.find(context)
    if (account == null) {
      PassHost.uninstall()
      installedFor = null
      return false
    }
    val accountId = IsmouAccounts.accountIdOf(context, account) ?: return false
    val baseUrl = IsmouAccounts.appUrlOf(context, account, APP_ID) ?: return false
    val key = "$accountId\n$baseUrl"
    if (installedFor != key) {
      // Another account, or another address: the cached records of the last one are not this one's.
      PassHost.uninstall()
      PassHost.install(context, baseUrl, AccountSession(context, account))
      installedFor = key
    }
    return true
  }

  /**
   * The session's bearer from the account's Pass token (`AccountManager`, the Ismou app's
   * authenticator). Asked with `renew`, the last token is forgotten first, so the next is minted afresh.
   * Errors are the account's: [AppSessionException] (no session at Pass, or a permission not granted),
   * [SignInRequiredException] (sign in again), or an `IOException` when the core can't be reached.
   */
  private class AccountSession(context: Context, private val account: Account) : PassSessionProvider {
    private val context = context.applicationContext

    @Volatile
    private var last: String? = null

    override fun bearer(renew: Boolean): String {
      if (renew) last?.let { IsmouAccounts.forgetToken(context, it) }
      return mint().also { last = it }
    }

    private fun mint(): String = try {
      AccountManager.get(context).blockingGetAuthToken(account, TokenScope.PASS.authTokenType, true)
        ?: throw SignInRequiredException("${account.name} must sign in again.")
    } catch (error: AuthenticatorException) {
      val message = error.message.orEmpty()
      val code = listOf(AccountTokens.NO_APP, AccountTokens.CONSENT_REQUIRED).firstOrNull { message.startsWith("$it: ") }
      if (code != null) throw AppSessionException(code, message.removePrefix("$code: "))
      throw SignInRequiredException("No token for ${account.name}.", error)
    } catch (error: OperationCanceledException) {
      throw SignInRequiredException("Signing in was cancelled.", error)
    }
  }
}
