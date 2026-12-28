package net.ismou.pass.autofill

import net.ismou.pass.vault.model.SettingsContent

/** "Never save on": the sites and apps the account doesn't want to be offered a save for. */
object NeverSave {
  fun covers(caller: Caller, settings: SettingsContent): Boolean = when (caller) {
    is Caller.App -> caller.packageName in settings.neverSaveApps
    is Caller.Web -> caller.host in settings.neverSave
  }
}
