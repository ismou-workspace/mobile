package net.ismou.core

import android.accounts.Account
import android.content.AbstractThreadedSyncAdapter
import android.content.ContentProviderClient
import android.content.Context
import android.content.SyncResult
import android.os.Bundle
import android.util.Log
import kotlinx.coroutines.runBlocking
import java.io.IOException

/**
 * What every Ismou sync adapter shares: the core API of the account, how failures count for
 * Android (which retries network ones), and the status the app's screen shows.
 */
abstract class IsmouSyncAdapter(context: Context, private val scope: TokenScope) :
  AbstractThreadedSyncAdapter(context, true) {
  /** Syncs, returning how many entries the device holds now. */
  protected abstract suspend fun sync(
    account: Account,
    provider: ContentProviderClient,
    api: CoreApi,
    result: SyncResult,
  ): Int

  /** Once a sync ended, well or not, and its status is kept. */
  protected open suspend fun onSynced(account: Account) {}

  override fun onPerformSync(
    account: Account,
    extras: Bundle,
    authority: String,
    provider: ContentProviderClient,
    result: SyncResult,
  ) {
    if (account.type != IsmouAccounts.ACCOUNT_TYPE) return
    try {
      val api = CoreApi(IsmouAccounts.serverOf(context, account), account, AccountTokens(context, scope))
      val count = runBlocking { sync(account, provider, api, result) }
      SyncStatus.succeeded(context, authority, count)
    } catch (failure: Exception) {
      Log.w("IsmouSync", "Syncing $authority failed", failure)
      when {
        failure is SignInRequiredException -> result.stats.numAuthExceptions++
        failure is IOException || (failure is CoreException && !failure.isRefusal) -> result.stats.numIoExceptions++
        else -> result.databaseError = true
      }
      SyncStatus.failed(context, authority, failure.message ?: failure.javaClass.simpleName)
    }
    runBlocking { onSynced(account) }
  }
}
