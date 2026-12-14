package net.ismou.authenticator

import android.accounts.AbstractAccountAuthenticator
import android.accounts.Account
import android.accounts.AccountAuthenticatorResponse
import android.accounts.AccountManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.os.IBinder
import android.util.Log
import net.ismou.core.AccountTokens
import net.ismou.core.IsmouAccounts
import net.ismou.core.Permissions
import net.ismou.core.TokenScope

/** Where Android finds the authenticator of the Ismou account. */
class IsmouAuthenticatorService : Service() {
  private lateinit var authenticator: IsmouAuthenticator

  override fun onCreate() {
    super.onCreate()
    authenticator = IsmouAuthenticator(this)
  }

  override fun onBind(intent: Intent?): IBinder? = authenticator.iBinder
}

/**
 * The authenticator of the Ismou account. Its password is the refresh token: every access token
 * any Ismou app gets is minted from it here, narrowed to that app's [TokenScope], one refresh at
 * a time (the token rotates on each, and a replayed one revokes the whole grant).
 */
class IsmouAuthenticator(private val context: Context) : AbstractAccountAuthenticator(context) {
  private val accounts = AccountManager.get(context)

  override fun addAccount(
    response: AccountAuthenticatorResponse,
    accountType: String,
    authTokenType: String?,
    requiredFeatures: Array<out String>?,
    options: Bundle?,
  ): Bundle = signInIntent(response, server = options?.getString(IsmouAccounts.KEY_SERVER), account = null)

  override fun getAuthToken(
    response: AccountAuthenticatorResponse,
    account: Account,
    authTokenType: String,
    options: Bundle?,
  ): Bundle {
    val scope =
      TokenScope.fromAuthTokenType(authTokenType)
        ?: return error(AccountManager.ERROR_CODE_BAD_ARGUMENTS, "Unknown token type $authTokenType")
    return try {
      val token = Tokens.accessToken(context, account, scope)
      Bundle().apply {
        putString(AccountManager.KEY_ACCOUNT_NAME, account.name)
        putString(AccountManager.KEY_ACCOUNT_TYPE, account.type)
        putString(AccountManager.KEY_AUTHTOKEN, token.value)
        // Custom tokens: Android caches this one for its caller until then.
        putLong(KEY_CUSTOM_TOKEN_EXPIRY, token.expiresAt - EXPIRY_MARGIN_MS)
      }
    } catch (gone: InvalidGrantException) {
      Log.w(TAG, "The grant of ${account.name} is gone; it must sign in again.")
      signInIntent(response, IsmouAccounts.serverOf(context, account), account, scope.authTokenType)
    } catch (missing: NoSuchAppException) {
      error(AccountManager.ERROR_CODE_BAD_ARGUMENTS, "${AccountTokens.NO_APP}: ${missing.message}")
    } catch (unallowed: ConsentRequiredException) {
      // The account never allowed the app (or not all of it): signing in again shows it on the
      // consent screen, which asks for what is missing.
      Log.w(TAG, "No ${scope.authTokenType} consent from ${account.name}: ${unallowed.message}")
      error(AccountManager.ERROR_CODE_BAD_REQUEST, "${AccountTokens.CONSENT_REQUIRED}: ${unallowed.message}")
    } catch (refused: OAuthException) {
      // The core refused the scope the grant lacks, or the app's consent (a session code): the
      // same consent screen.
      Log.w(TAG, "No ${scope.authTokenType} session for ${account.name}: ${refused.error}")
      if (refused.error == "consent_required" || refused.error == "invalid_scope") {
        error(AccountManager.ERROR_CODE_BAD_REQUEST, "${AccountTokens.CONSENT_REQUIRED}: ${refused.message}")
      } else {
        error(AccountManager.ERROR_CODE_NETWORK_ERROR, refused.message ?: refused.error)
      }
    } catch (failure: Exception) {
      Log.w(TAG, "No token for ${account.name}", failure)
      error(AccountManager.ERROR_CODE_NETWORK_ERROR, failure.message ?: "Network error")
    }
  }

  override fun getAuthTokenLabel(authTokenType: String): String = authTokenType

  /**
   * Signs the account in again, at its own Ismou, for [authTokenType]'s scope when one is named (the
   * app that asked for a permission): the permissions granted so far are kept either way.
   */
  override fun updateCredentials(
    response: AccountAuthenticatorResponse,
    account: Account,
    authTokenType: String?,
    options: Bundle?,
  ): Bundle = signInIntent(response, IsmouAccounts.serverOf(context, account), account, authTokenType)

  override fun confirmCredentials(response: AccountAuthenticatorResponse, account: Account, options: Bundle?): Bundle? =
    null

  override fun hasFeatures(
    response: AccountAuthenticatorResponse,
    account: Account,
    features: Array<out String>,
  ): Bundle = Bundle().apply { putBoolean(AccountManager.KEY_BOOLEAN_RESULT, features.isEmpty()) }

  override fun editProperties(response: AccountAuthenticatorResponse, accountType: String): Bundle? = null

  private fun signInIntent(
    response: AccountAuthenticatorResponse,
    server: String?,
    account: Account?,
    authTokenType: String? = null,
  ): Bundle =
    Bundle().apply {
      putParcelable(AccountManager.KEY_INTENT, SignInActivity.intent(context, response, server, account, authTokenType))
    }

  private fun error(code: Int, message: String) =
    Bundle().apply {
      putInt(AccountManager.KEY_ERROR_CODE, code)
      putString(AccountManager.KEY_ERROR_MESSAGE, message)
    }

  companion object {
    private const val TAG = "IsmouAuthenticator"

    /** `AccountManager.KEY_CUSTOM_TOKEN_EXPIRY`, hidden from the SDK. */
    private const val KEY_CUSTOM_TOKEN_EXPIRY = "android.accounts.expiry"

    private const val EXPIRY_MARGIN_MS = 30_000L
  }
}

/**
 * Mints access tokens from the refresh token, one refresh at a time in the process. No cache of
 * its own: Android keeps each caller's token until its expiry, and forgets it when the caller
 * invalidates it (a token the core refused must not come back).
 *
 * For an app's API (a scope with an audience), the token is the account's session at the app,
 * kept in the account's user data with the app's address (from the core's launcher) while it
 * lasts; a new one is opened with a session code the core gives for its own token.
 */
internal object Tokens {
  class Token(val value: String, val expiresAt: Long)

  /**
   * A token of [scope] for [account]. The refresh token is narrowed to the scope's permissions, so
   * the core refuses (`invalid_scope`) a grant that lacks one: the consent screen asks for it. An
   * app's token is the account's session there, which must hold the scope's permissions too: the
   * app's server reports what the core's redeem allowed, when it does, and what it lacks is
   * [ConsentRequiredException].
   */
  @Synchronized
  fun accessToken(context: Context, account: Account, scope: TokenScope): Token {
    val accounts = AccountManager.get(context)
    scope.audience
      ?.let { IsmouAccounts.appSessionOf(context, account, it, scope.permissions) }
      ?.let { (token, expiresAt) -> return Token(token, expiresAt) }
    val refreshToken = accounts.getPassword(account) ?: throw InvalidGrantException("No refresh token.")
    val client = OAuthClient(IsmouAccounts.serverOf(context, account))
    val response = client.refresh(refreshToken, scope.permissions)
    response.refreshToken?.let { accounts.setPassword(account, it) }
    val audience = scope.audience ?: return tokenOf(response)
    val appUrl = client.appUrl(response.accessToken, audience) ?: throw NoSuchAppException(audience)
    accounts.setUserData(account, IsmouAccounts.appUrlKey(audience), appUrl)
    val session = client.openAppSession(appUrl, client.sessionCode(response.accessToken, audience))
    session.scope?.let { allowed ->
      val missing = Permissions.missing(scope.permissions, allowed)
      if (missing.isNotEmpty()) throw ConsentRequiredException(audience, missing)
    }
    IsmouAccounts.keepAppSession(context, account, audience, session.token, session.expiresAt, scope.permissions)
    return Token(session.token, session.expiresAt)
  }

  private fun tokenOf(response: TokenResponse) =
    Token(response.accessToken, System.currentTimeMillis() + response.expiresIn * 1000)
}

/** The account's core has no such app, or the account can't open it. */
class NoSuchAppException(appId: String) : Exception("This Ismou has no $appId.")

/**
 * The account never allowed an app the [missing] permissions it needs: the consent screen of the
 * Ismou app asks for them (the `CONSENT_REQUIRED` error, see `AccountTokens`).
 */
class ConsentRequiredException(appId: String, val missing: List<String>) :
  Exception("${missing.joinToString(" ")} not allowed to $appId.")
