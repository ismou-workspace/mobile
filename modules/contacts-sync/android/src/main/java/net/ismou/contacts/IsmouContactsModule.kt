package net.ismou.contacts

import android.content.ContentResolver
import android.content.Context
import android.content.Intent
import android.provider.ContactsContract
import android.provider.Settings
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import net.ismou.contacts.sync.R
import net.ismou.core.IsmouAccounts
import net.ismou.core.SyncStatus

/** What the Contacts app asks of its sync beyond `IsmouSync` (`src/index.ts`). */
class IsmouContactsModule : Module() {
  private val context: Context
    get() = appContext.reactContext?.applicationContext ?: throw CodedException("NO_CONTEXT", "No Android context.", null)

  override fun definition() =
    ModuleDefinition {
      Name("IsmouContacts")

      AsyncFunction("report") Coroutine { ->
        withContext(Dispatchers.IO) { reportSync(context) }
      }

      /** Stops the sync and takes its contacts off the phone; a change not sent yet stays. */
      AsyncFunction("turnOff") Coroutine { ->
        withContext(Dispatchers.IO) { turnOff(context) }
      }

      AsyncFunction("openPhoneContacts") { ->
        open(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_APP_CONTACTS))
      }

      AsyncFunction("openSyncSettings") { ->
        open(Intent(Settings.ACTION_SYNC_SETTINGS))
      }
    }

  private fun open(intent: Intent) {
    context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
  }

  private suspend fun turnOff(context: Context) {
    val account = IsmouAccounts.find(context) ?: return
    val authority = ContactsContract.AUTHORITY
    SyncStatus.disable(account, authority)
    ContentResolver.cancelSync(account, authority)
    if (contactsAllowed(context)) {
      context.contentResolver.acquireContentProviderClient(authority)?.use { provider ->
        DeviceContacts(provider, account, context.getString(R.string.ismou_contacts_untitled)).removeUnchanged()
      }
    }
    SyncStatus.forget(context, authority)
    reportSync(context)
  }
}
