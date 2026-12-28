package net.ismou.pass.vault.match

import net.ismou.pass.vault.TestSupport
import net.ismou.pass.vault.model.Common
import net.ismou.pass.vault.model.DecryptedItem
import net.ismou.pass.vault.model.LoginContent
import net.ismou.pass.vault.model.NoteContent
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class MatchingTest {
  private fun login(title: String, vararg urls: String, trashed: Boolean = false) = DecryptedItem(
    id = title,
    vaultId = "v",
    revision = 0,
    trashedAt = if (trashed) TestSupport.NOW else null,
    createdAt = TestSupport.NOW,
    updatedAt = TestSupport.NOW,
    content = LoginContent(common = Common(title = title), urls = urls.toList()),
  )

  @Test
  fun theGeneratedMatrixAgreesWithTheWebsMatchSite() {
    val rows = TestSupport.resource("matching-vectors.json").getJSONArray("matchSite")
    var checked = 0
    for (i in 0 until rows.length()) {
      val row = rows.getJSONObject(i)
      val saved = row.getString("saved")
      val page = row.getString("page")
      // The web has no apps: its androidapp rows are 0 by construction; apps are tested below.
      if (saved.startsWith("androidapp") || page.startsWith("androidapp")) continue
      assertEquals("$saved vs $page", row.getInt("score"), Matching.matchSite(saved, page))
      checked++
    }
    assertTrue(checked > 200)
  }

  @Test
  fun sameHostAndPortScoreTwoAndSameDomainOne() {
    assertEquals(2, Matching.matchSite("https://login.example.com", "https://login.example.com/path?q=1"))
    assertEquals(1, Matching.matchSite("https://example.com", "https://www.example.com"))
    assertEquals(0, Matching.matchSite("https://example.com", "https://example.org"))
    assertEquals(0, Matching.matchSite("https://example.com:8443", "https://example.com:9443"))
  }

  @Test
  fun anHttpsLoginNeverGoesToAPlainHttpPageButAnHttpLoginMayGoToHttps() {
    assertEquals(0, Matching.matchSite("https://example.com", "http://example.com"))
    assertEquals(2, Matching.matchSite("http://example.com", "https://example.com"))
    // This machine: HTTP is no risk on localhost.
    assertEquals(2, Matching.matchSite("https://localhost:3000", "http://localhost:3000"))
  }

  @Test
  fun privateSuffixesAreDifferentSites() {
    assertEquals(0, Matching.matchSite("https://a.github.io", "https://b.github.io"))
    assertEquals(0, Matching.matchSite("https://a.github.io", "https://github.io"))
  }

  @Test
  fun ipAddressesAndLocalNamesMatchTheirExactHostOnly() {
    assertEquals(2, Matching.matchSite("https://192.168.0.10", "https://192.168.0.10"))
    assertEquals(0, Matching.matchSite("https://192.168.0.10", "https://192.168.0.11"))
    assertNull(RegistrableDomain.of("localhost"))
    assertNull(RegistrableDomain.of("192.168.0.10"))
    assertEquals("example.co.uk", RegistrableDomain.of("shop.example.co.uk"))
  }

  @Test
  fun rankingSkipsTheTrashAndPutTheBestFirst() {
    val items = listOf(
      login("domain", "https://www.example.com"),
      login("exact", "https://login.example.com"),
      login("trashed", "https://login.example.com", trashed = true),
      DecryptedItem("n", "v", 0, null, TestSupport.NOW, TestSupport.NOW, NoteContent(Common(title = "note"))),
      login("other", "https://example.org"),
    )
    val ranked = Matching.rankLogins(items, "https://login.example.com/home")
    assertEquals(listOf("exact", "domain"), ranked.map { it.item.id })
    assertEquals(listOf(2, 1), ranked.map { it.score })
  }

  @Test
  fun androidAppsMatchTheirPackageExactly() {
    assertEquals(2, Matching.matchSite("androidapp://net.example.app", "androidapp://net.example.app"))
    assertEquals(0, Matching.matchSite("androidapp://net.example.app", "androidapp://net.example.other"))
    assertEquals(0, Matching.matchSite("androidapp://net.example.app", "androidapp://Net.example.app"))
    assertEquals(0, Matching.matchSite("androidapp://net.example.app", "https://example.com"))
    assertEquals(0, Matching.matchSite("https://example.com", "androidapp://net.example.app"))
    assertEquals(
      listOf("app"),
      Matching.rankLogins(listOf(login("app", "androidapp://net.example.app")), "androidapp://net.example.app")
        .map { it.item.id },
    )
    assertTrue(AppTarget.matchApp(listOf("https://x.example", "androidapp://net.example.app"), "net.example.app"))
    assertFalse(AppTarget.matchApp(listOf("androidapp://net.example.app"), "net.example"))
  }

  @Test
  fun aPackageNameIsDotSeparatedJavaIdentifiersWithNoReservedWord() {
    assertEquals("net.example.app", AppTarget.appOf("androidapp://net.example.app"))
    assertEquals("net.example.app", AppTarget.appOf("  androidapp://net.example.app  "))
    assertNull(AppTarget.appOf("androidapp://example"))
    assertNull(AppTarget.appOf("androidapp://net.class.app"))
    assertNull(AppTarget.appOf("androidapp://net.example-app"))
    assertNull(AppTarget.appOf("androidapp://net.1example.app"))
    assertNull(AppTarget.appOf("androidapp://net..app"))
    assertNull(AppTarget.appOf("ANDROIDAPP://net.example.app"))
    assertNull(AppTarget.appOf("https://net.example.app"))
    assertNull(AppTarget.appOf("androidapp://_.example"))
    assertNull(AppTarget.appOf("androidapp://net.example.app/"))
    assertNull(AppTarget.appOf("androidapp://net.éxample.app"))
  }
}
