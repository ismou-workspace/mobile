package net.ismou.core

import android.accounts.Account
import android.accounts.AccountManager
import android.accounts.AuthenticatorException
import android.accounts.OperationCanceledException
import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** The account can't get a token: signed out, revoked, or it must sign in again. */
class SignInRequiredException(message: String, cause: Throwable? = null) : Exception(message, cause)

/**
 * No session at this app: the core has no such app ([AccountTokens.NO_APP]), or the account never
 * allowed it ([AccountTokens.CONSENT_REQUIRED]: signing in again shows it). [reason] is the core's.
 */
class AppSessionException(val code: String, val reason: String) : Exception(reason)

/**
 * Access tokens of the device account, from whichever Ismou app holds the active authenticator:
 * `AccountManager` calls it, and it refreshes one at a time. Never blocks the main thread.
 */
class AccountTokens(context: Context, private val scope: TokenScope) {
  private val context = context.applicationContext
  private val accounts = AccountManager.get(this.context)

  /** With [notify] false, a sign-in the account owes is not said by a notification of Android. */
  suspend fun accessToken(account: Account, notify: Boolean = true): String =
    withContext(Dispatchers.IO) {
      try {
        HubConnection.held(context) { accounts.blockingGetAuthToken(account, scope.authTokenType, notify) }
          ?: throw SignInRequiredException("${account.name} must sign in again.")
      } catch (error: AuthenticatorException) {
        val message = error.message.orEmpty()
        val code = listOf(NO_APP, CONSENT_REQUIRED).firstOrNull { message.startsWith("$it: ") }
        if (code != null) throw AppSessionException(code, message.removePrefix("$code: "))
        throw SignInRequiredException("No token for ${account.name}.", error)
      } catch (error: OperationCanceledException) {
        throw SignInRequiredException("Signing in was cancelled.", error)
      }
    }

  /** A token refused (by the core, or the app): the next one is minted afresh. */
  fun invalidate(token: String) {
    IsmouAccounts.forgetToken(context, token)
  }

  companion object {
    /** Error prefixes the authenticator gives for an app session it can't open. */
    const val NO_APP = "NO_APP"
    const val CONSENT_REQUIRED = "CONSENT_REQUIRED"
  }
}
