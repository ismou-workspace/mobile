package net.ismou.core

import android.content.Context
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** The Android sync of an Ismou app's provider, to its screen (`src/index.ts`). */
class IsmouSyncModule : Module() {
  private val context: Context
    get() = appContext.reactContext?.applicationContext ?: throw CodedException("NO_CONTEXT", "No Android context.", null)

  override fun definition() =
    ModuleDefinition {
      Name("IsmouSync")

      /** Turns the sync of `authority` on for the device account, and runs it now. */
      AsyncFunction("syncNow") { authority: String ->
        val account = IsmouAccounts.find(context) ?: throw CodedException("SIGNED_OUT", "No Ismou account.", null)
        SyncStatus.enable(account, authority)
        SyncStatus.requestNow(account, authority)
      }

      /** Turns the sync of `authority` on for the device account, if there is one. */
      AsyncFunction("enable") { authority: String ->
        IsmouAccounts.find(context)?.let { SyncStatus.enable(it, authority) }
      }

      /** Turns the sync of `authority` off for the device account: Android stops syncing it on its own. */
      AsyncFunction("disable") { authority: String ->
        IsmouAccounts.find(context)?.let { SyncStatus.disable(it, authority) }
      }

      AsyncFunction("getStatus") { authority: String ->
        val status = SyncStatus.of(context, authority)
        val account = IsmouAccounts.find(context)
        mapOf(
          "lastSyncAt" to status.lastSyncAt?.toDouble(),
          "lastError" to status.lastError,
          "count" to status.count,
          "syncing" to (account != null && SyncStatus.isActive(account, authority)),
          "enabled" to (account != null && SyncStatus.isEnabled(account, authority)),
        )
      }
    }
}
