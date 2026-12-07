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
 * The core gives no token of this app's API: it has no such app ([AccountTokens.NO_APP]), or
 * refused ([AccountTokens.REFUSED]: the account never allowed the app). [reason] is the core's.
 */
class AppTokenException(val code: String, val reason: String) : Exception(reason)

/**
 * Access tokens of the device account, from whichever Ismou app holds the active authenticator:
 * `AccountManager` calls it, and it refreshes one at a time. Never blocks the main thread.
 */
class AccountTokens(context: Context, private val scope: TokenScope) {
  private val accounts = AccountManager.get(context.applicationContext)

  suspend fun accessToken(account: Account): String =
    withContext(Dispatchers.IO) {
      try {
        accounts.blockingGetAuthToken(account, scope.authTokenType, true)
          ?: throw SignInRequiredException("${account.name} must sign in again.")
      } catch (error: AuthenticatorException) {
        val message = error.message.orEmpty()
        val code = listOf(NO_APP, REFUSED).firstOrNull { message.startsWith("$it: ") }
        if (code != null) throw AppTokenException(code, message.removePrefix("$code: "))
        throw SignInRequiredException("No token for ${account.name}.", error)
      } catch (error: OperationCanceledException) {
        throw SignInRequiredException("Signing in was cancelled.", error)
      }
    }

  /** A token the core refused: the next one is minted afresh. */
  fun invalidate(token: String) {
    accounts.invalidateAuthToken(IsmouAccounts.ACCOUNT_TYPE, token)
  }

  companion object {
    /** Error prefixes the authenticator gives for an app token it can't get. */
    const val NO_APP = "NO_APP"
    const val REFUSED = "APP_REFUSED"
  }
}
