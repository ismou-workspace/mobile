package net.ismou.core

import android.accounts.Account
import android.accounts.AccountManager
import android.content.Context

/**
 * The Ismou account of the device: one Android account type, shared by every Ismou app signed
 * with the same key. Its password is the refresh token, kept by Android; its user data says where
 * its Ismou is and who it is there.
 */
object IsmouAccounts {
  /** The account type every Ismou app declares an authenticator for (`authenticator.xml`). */
  const val ACCOUNT_TYPE = "net.ismou.account"

  /** The OAuth client of the Ismou mobile apps (`native-client.json`). */
  const val CLIENT_ID = "ismou-mobile"

  /** User data: the address of the core. */
  const val KEY_SERVER = "server"

  /** User data: the account's id at the core (`sub`). */
  const val KEY_ACCOUNT_ID = "accountId"

  /** User data: the account's display name. */
  const val KEY_DISPLAY_NAME = "displayName"

  /** User data: the address of an app the account calls the API of (`appUrl:<app id>`). */
  fun appUrlKey(appId: String) = "appUrl:$appId"

  /**
   * User data: the account's session at an app (`appSession:<app id>`), as `<expiry ms> <token>`:
   * every Ismou app of the device uses the same one.
   */
  fun appSessionKey(appId: String) = "appSession:$appId"

  /** The account's session at the app [appId], while it lasts: its token, and its expiry. */
  fun appSessionOf(context: Context, account: Account, appId: String): Pair<String, Long>? {
    val stored = AccountManager.get(context).getUserData(account, appSessionKey(appId)) ?: return null
    val expiresAt = stored.substringBefore(' ').toLongOrNull() ?: return null
    val token = stored.substringAfter(' ')
    return if (expiresAt > System.currentTimeMillis() && token.isNotEmpty()) token to expiresAt else null
  }

  fun keepAppSession(context: Context, account: Account, appId: String, token: String, expiresAt: Long) {
    AccountManager.get(context).setUserData(account, appSessionKey(appId), "$expiresAt $token")
  }

  /**
   * Forgets [token], refused by the app or the core: Android's cache of it, and the app session it
   * is, if it is one; the next token asked for is minted (or the session opened) afresh.
   */
  fun forgetToken(context: Context, token: String) {
    val accounts = AccountManager.get(context)
    accounts.invalidateAuthToken(ACCOUNT_TYPE, token)
    val account = find(context) ?: return
    for (scope in TokenScope.entries) {
      val appId = scope.audience ?: continue
      if (appSessionOf(context, account, appId)?.first == token) {
        accounts.setUserData(account, appSessionKey(appId), null)
      }
    }
  }

  /** The Ismou account of the device, if one is signed in (the first one: one is supported). */
  fun find(context: Context): Account? =
    AccountManager.get(context).getAccountsByType(ACCOUNT_TYPE).firstOrNull()

  /** The core this account belongs to. */
  fun serverOf(context: Context, account: Account): String =
    AccountManager.get(context).getUserData(account, KEY_SERVER)
      ?: throw IllegalStateException("The account ${account.name} names no server.")

  /** The account's id at the core: the owner of its own entities. */
  fun accountIdOf(context: Context, account: Account): String? =
    AccountManager.get(context).getUserData(account, KEY_ACCOUNT_ID)

  /** Where the app [appId] is, as the core's launcher said when its last token was minted. */
  fun appUrlOf(context: Context, account: Account, appId: String): String? =
    AccountManager.get(context).getUserData(account, appUrlKey(appId))
}
