package net.ismou.contacts

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.provider.ContactsContract
import net.ismou.core.DeviceName
import net.ismou.core.IsmouAccounts
import net.ismou.core.PhoneSync
import net.ismou.core.SyncStatus

/** Whether the phone lets Contacts read and write its address book. */
internal fun contactsAllowed(context: Context): Boolean =
  listOf(Manifest.permission.READ_CONTACTS, Manifest.permission.WRITE_CONTACTS).all {
    context.checkSelfPermission(it) == PackageManager.PERMISSION_GRANTED
  }

/** Tells Contacts how this phone's synchronisation stands now. */
internal suspend fun reportSync(context: Context) {
  val account = IsmouAccounts.find(context) ?: return
  val authority = ContactsContract.AUTHORITY
  val status = SyncStatus.of(context, authority)
  val state =
    syncState(contactsAllowed(context), SyncStatus.isEnabled(account, authority), status.lastError != null)
  val next = status.nextAttemptAt.takeIf { state == "failed" }
  PhoneSync.report(context, syncReport(DeviceName.of(context), state, status.count, status.lastSyncAt, next))
}
