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
