package net.ismou.pass.autofill

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class CallerTest {
  private val chrome = "com.android.chrome"

  /** Chrome's release certificate (Google's privileged-apps list): the digest a genuine Chrome presents. */
  private val chromeSigned = listOf("F0:FD:6C:5B:41:0F:25:CB:25:C3:B5:33:46:C8:97:2F:AE:30:F8:EE:74:11:DF:91:04:80:AD:6B:2D:60:DB:83")
  private val pinned = listOf(TrustedBrowser("org.example.pinned", setOf("aa:bb:cc")))

  @Test
  fun aNonBrowserAppNeverClaimsAWebDomain() {
    // Any app can set a web domain on its views: only a trusted browser's domain counts.
    val caller = CallerResolver.resolve("com.evil.app", emptyList(), "https", "example.com")
    assertEquals(Caller.App("com.evil.app"), caller)
  }

  @Test
  fun aTrustedBrowserReportsItsPage() {
    val caller = CallerResolver.resolve(chrome, chromeSigned, "https", "Login.Example.com.")
    assertEquals(Caller.Web(chrome, "https", "login.example.com"), caller)
    assertEquals("https://login.example.com", caller.page)
  }

  @Test
  fun aBrowserWithTheWrongCertificateReportsNoPage() {
    // Chrome's name, another certificate: its domain is not believed, the caller is the app itself.
    val caller = CallerResolver.resolve(chrome, listOf("00:11"), "https", "login.example.com")
    assertEquals(Caller.App(chrome), caller)
  }

  @Test
  fun anHttpPageKeepsItsScheme() {
    val caller = CallerResolver.resolve(chrome, chromeSigned, "http", "example.com")
    assertEquals(Caller.Web(chrome, "http", "example.com"), caller)
    // Anything else than http is treated as https: never a scheme the page did not report.
    assertEquals(Caller.Web(chrome, "https", "example.com"), CallerResolver.resolve(chrome, chromeSigned, null, "example.com"))
  }

  @Test
  fun aBrowserWithoutAHostIsTheBrowserItself() {
    assertEquals(Caller.App(chrome), CallerResolver.resolve(chrome, emptyList(), "https", "exa mple.com"))
    assertEquals(Caller.App(chrome), CallerResolver.resolve(chrome, emptyList(), "https", "https://example.com"))
    assertEquals(Caller.App(chrome), CallerResolver.resolve(chrome, emptyList(), "https", "   "))
    assertEquals(Caller.App(chrome), CallerResolver.resolve(chrome, emptyList(), "https", null))
  }

  @Test
  fun aBrowserWithPinnedDigestsNeedsOneOfThem() {
    assertEquals(
      Caller.Web("org.example.pinned", "https", "example.com"),
      CallerResolver.resolve("org.example.pinned", listOf("AA:BB:CC"), "https", "example.com", pinned),
    )
    // The same package signed with another key: an app, not a browser.
    assertEquals(
      Caller.App("org.example.pinned"),
      CallerResolver.resolve("org.example.pinned", listOf("11:22"), "https", "example.com", pinned),
    )
  }

  @Test
  fun aBrowserWithADigestIsRefusedWithAnotherCertificate() {
    val chromeRelease = "F0:FD:6C:5B:41:0F:25:CB:25:C3:B5:33:46:C8:97:2F:AE:30:F8:EE:74:11:DF:91:04:80:AD:6B:2D:60:DB:83"
    // The package name alone, no certificate, or a certificate that is not Chrome's: refused.
    assertFalse(BrowserAllowList.isTrusted(chrome, emptyList()))
    assertFalse(BrowserAllowList.isTrusted(chrome, listOf("00:11")))
    assertFalse(BrowserAllowList.isTrusted("com.example.notabrowser", listOf(chromeRelease)))
    // Chrome's release certificate, in any case or with colons: trusted.
    assertTrue(BrowserAllowList.isTrusted(chrome, listOf(chromeRelease)))
    assertTrue(BrowserAllowList.isTrusted(chrome, listOf(chromeRelease.replace(":", "").lowercase())))
  }

  @Test
  fun aBrowserSignedWithAnotherPackagesCertificateIsRefused() {
    // Chrome's certificate presented by Firefox: the digest is Chrome's, so Firefox is refused.
    val chromeRelease = "F0:FD:6C:5B:41:0F:25:CB:25:C3:B5:33:46:C8:97:2F:AE:30:F8:EE:74:11:DF:91:04:80:AD:6B:2D:60:DB:83"
    assertFalse(BrowserAllowList.isTrusted("org.mozilla.firefox", listOf(chromeRelease)))
  }

  @Test
  fun theChromiumUserdebugCertificateIsNotTrusted() {
    // Google's list also carries Chrome's userdebug certificate: a development build, never trusted.
    val chromeUserdebug = "19:75:B2:F1:71:77:BC:89:A5:DF:F3:1F:9E:64:A6:CA:E2:81:A5:3D:C1:D1:D5:9B:1D:14:7F:E1:C8:2A:FA:00"
    assertFalse(BrowserAllowList.isTrusted(chrome, listOf(chromeUserdebug)))
  }

  @Test
  fun everyTrustedBrowserHasItsReleaseDigestsFromTheList() {
    val byPackage = BrowserAllowList.browsers.associate { it.packageName to it.certificateDigests }
    assertEquals(12, byPackage.size)
    assertTrue(byPackage.values.all { it.isNotEmpty() })
    assertEquals(2, byPackage.getValue("com.chrome.beta").size)
    assertEquals(1, byPackage.getValue("com.opera.browser").size)
  }

  @Test
  fun digestsCompareWithoutCaseOrColons() {
    assertTrue(BrowserAllowList.isTrusted("org.example.pinned", listOf("aabbcc"), pinned))
    assertTrue(BrowserAllowList.isTrusted("org.example.pinned", listOf("AaBbCc"), pinned))
    assertFalse(BrowserAllowList.isTrusted("org.example.pinned", listOf("aabbdd"), pinned))
  }

  @Test
  fun theListNamesTheBrowsersPassTargets() {
    val names = BrowserAllowList.browsers.map { it.packageName }.toSet()
    assertTrue(names.containsAll(listOf(
      "com.android.chrome", "com.chrome.beta", "com.chrome.dev", "com.chrome.canary",
      "org.mozilla.firefox", "org.mozilla.firefox_beta", "org.mozilla.fenix",
      "com.microsoft.emmx", "com.brave.browser", "com.sec.android.app.sbrowser", "com.opera.browser",
      "com.duckduckgo.mobile.android",
    )))
  }

  @Test
  fun thePrivilegedAllowListListsOnlyBrowsersWithADigest() {
    val json = org.json.JSONObject(BrowserAllowList.privilegedAllowlistJson(pinned + TrustedBrowser("org.example.open")))
    val allow = json.getJSONArray("allow")
    assertEquals(1, allow.length())
    val entry = allow.getJSONObject(0)
    assertEquals("android", entry.getString("type"))
    val info = entry.getJSONObject("info")
    assertEquals("org.example.pinned", info.getString("package_name"))
    val signature = info.getJSONArray("signatures").getJSONObject(0)
    assertEquals("release", signature.getString("build"))
    assertEquals("AA:BB:CC", signature.getString("cert_fingerprint_sha256"))
  }

  @Test
  fun validHostRejectsWhatIsNotAHost() {
    assertEquals("example.com", CallerResolver.validHost("example.com"))
    assertEquals("192.168.0.1", CallerResolver.validHost("192.168.0.1"))
    assertEquals(null, CallerResolver.validHost("example.com/path"))
    assertEquals(null, CallerResolver.validHost("example.com:443"))
    assertEquals(null, CallerResolver.validHost("under_score.com"))
  }

  private val duckduckgo = "com.duckduckgo.mobile.android"
  private val duckduckgoSigned = listOf("BB:7B:B3:1C:57:3C:46:A1:DA:7F:C5:C5:28:A6:AC:F4:32:10:84:56:FE:EC:50:81:0C:7F:33:69:4E:B3:D2:D4")

  @Test
  fun duckDuckGoIsABrowserWhenItsReleaseIsSigned() {
    // DuckDuckGo's release certificate (Google's privileged-apps list): its pages are its origin.
    assertEquals(
      Caller.Web(duckduckgo, "https", "login.example.com"),
      CallerResolver.resolve(duckduckgo, duckduckgoSigned, "https", "login.example.com"),
    )
    assertTrue(BrowserAllowList.isTrusted(duckduckgo, duckduckgoSigned))
  }

  @Test
  fun duckDuckGoWithAnotherCertificateIsAnApp() {
    // The package name alone, or the debug build's certificate: the app is the caller, never a page.
    assertEquals(Caller.App(duckduckgo), CallerResolver.resolve(duckduckgo, emptyList(), "https", "example.com"))
    assertEquals(
      Caller.App(duckduckgo),
      CallerResolver.resolve(duckduckgo, listOf("C4:F0:9E:2B:D7:25:AD:F5:AD:92:0B:A2:80:27:66:AC:16:4A:C1:53:B3:EA:9E:08:48:B0:57:98:37:F7:6A:29"), "https", "example.com"),
    )
  }

  @Test
  fun theDebugPackageOfDuckDuckGoIsNotABrowser() {
    assertFalse(BrowserAllowList.isTrusted("com.duckduckgo.mobile.android.debug", duckduckgoSigned))
  }
}
