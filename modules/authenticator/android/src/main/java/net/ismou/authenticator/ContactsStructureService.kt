package net.ismou.authenticator

import android.app.Service
import android.content.Intent
import android.os.IBinder

/**
 * Never started: it only carries what an Ismou contact holds (`res/xml/ismou_contacts.xml`).
 * Contacts apps read it from the app whose authenticator Android uses, which may be any Ismou
 * app; without it, they show Ismou contacts read-only and never offer to store new ones there.
 */
class ContactsStructureService : Service() {
  override fun onBind(intent: Intent?): IBinder? = null
}
