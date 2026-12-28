package net.ismou.pass.autofill

import net.ismou.pass.vault.model.SettingsContent
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class NeverSaveTest {
  private val settings = SettingsContent(neverSave = listOf("example.com"), neverSaveApps = listOf("com.example.bank"))

  @Test
  fun aListedSiteOrAppIsCovered() {
    assertTrue(NeverSave.covers(Caller.Web("com.android.chrome", "https", "example.com"), settings))
    assertTrue(NeverSave.covers(Caller.App("com.example.bank"), settings))
  }

  @Test
  fun aSiteListDoesNotCoverAnAppNorAnotherHost() {
    assertFalse(NeverSave.covers(Caller.Web("com.android.chrome", "https", "login.example.com"), settings))
    assertFalse(NeverSave.covers(Caller.App("example.com"), settings))
  }
}
