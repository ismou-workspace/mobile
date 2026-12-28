package net.ismou.pass.vault.match

import net.ismou.pass.vault.cache.IndexedItem
import net.ismou.pass.vault.model.ItemType
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** The vectors of pass/contracts/test/sites-and-codes.test.ts (isSiteIconHost, siteIconHostOf). */
class SiteIconHostTest {
  @Test
  fun aPublicNameIsAnIconHost() {
    for (host in listOf("example.com", "login.example.co.uk", "ada.github.io")) {
      assertTrue(host, SiteIconHost.isSiteIconHost(host))
    }
  }

  @Test
  fun everythingElseIsNot() {
    for (host in listOf("localhost", "nas.local", "192.168.1.1", "example.com:8443", "EXAMPLE.com", "a b.com", "", ".example.com", "example.com.", "a..example.com")) {
      assertFalse("'$host'", SiteIconHost.isSiteIconHost(host))
    }
  }

  @Test
  fun anIconHostIsTheLoginsFirstWebSites() {
    assertEquals("accounts.example.com", SiteIconHost.hostOf(login("https://accounts.example.com/sign-in", "b.org")))
    assertEquals("example.com", SiteIconHost.hostOf(login("androidapp://net.example.app", "https://example.com")))
  }

  @Test
  fun noIconHostForAnAddressOrNothing() {
    assertNull(SiteIconHost.hostOf(login("http://127.0.0.1:8080")))
    assertNull(SiteIconHost.hostOf(login()))
    assertNull(SiteIconHost.hostOf(IndexedItem("c", ItemType.CARD, "Visa", "", emptyList())))
  }

  private fun login(vararg urls: String) = IndexedItem("l", ItemType.LOGIN, "Login", "", urls.toList())
}
