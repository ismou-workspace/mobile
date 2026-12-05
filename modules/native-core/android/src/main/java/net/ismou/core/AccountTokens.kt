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
        throw SignInRequiredException("No token for ${account.name}.", error)
      } catch (error: OperationCanceledException) {
        throw SignInRequiredException("Signing in was cancelled.", error)
      }
    }

  /** A token the core refused: the next one is minted afresh. */
  fun invalidate(token: String) {
    accounts.invalidateAuthToken(IsmouAccounts.ACCOUNT_TYPE, token)
  }
}
