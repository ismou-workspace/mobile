package net.ismou.pass.autofill

import net.ismou.pass.vault.match.AppTarget
import net.ismou.pass.vault.match.Matching
import java.util.Locale

/**
 * Who asks for a credential: an Android app, or a web page that a trusted browser reports.
 * [page] is what saved addresses are matched against (`Matching.rankLogins`).
 */
sealed class Caller {
  abstract val page: String

  /** The title a login made from this caller gets. */
  abstract val title: String

  /** A native app, or a browser on a page with no usable web domain: the app's package only. */
  data class App(val packageName: String) : Caller() {
    override val page: String get() = AppTarget.SCHEME + packageName
    override val title: String get() = packageName
  }

  /** A web page a trusted browser reports: its scheme and host (`https://login.example.com`). */
  data class Web(val browserPackage: String, val scheme: String, val host: String) : Caller() {
    val origin: String get() = "$scheme://$host"
    override val page: String get() = origin
    override val title: String get() = host
  }
}

/**
 * A browser trusted to report the web page it shows. [certificateDigests] are the SHA-256 digests
 * (hex) of its signing certificates. Empty means not verified yet: the package name alone decides.
 */
data class TrustedBrowser(val packageName: String, val certificateDigests: Set<String> = emptySet())

/**
 * The browsers whose web domain (`AssistStructure` `webDomain`, the origin of a credential request)
 * Pass believes. MAINTAINED BY HAND: a browser package added here, or a certificate digest that goes
 * stale on a release, is a phishing risk. The list covers the browsers that ship with Pass's targets
 * (Chrome and its channels, Firefox and its channels, Edge, Brave, Samsung Internet, Opera).
 *
 * The digests are the release signing certificates' SHA-256, from Google's privileged-apps list that
 * Credential Manager checks origins against: https://www.gstatic.com/gpm-passkeys-privileged-apps/apps.json
 * (fetched 2026-12-17; each package's `build: "release"` entries). The `userdebug` entries, and the
 * `.debug` builds of a browser, are left out. A browser with a digest is trusted only when signed with
 * one of them; a package name alone is refused.
 */
object BrowserAllowList {
  val browsers: List<TrustedBrowser> = listOf(
    TrustedBrowser(
      "com.android.chrome",
      setOf("F0:FD:6C:5B:41:0F:25:CB:25:C3:B5:33:46:C8:97:2F:AE:30:F8:EE:74:11:DF:91:04:80:AD:6B:2D:60:DB:83"),
    ),
    TrustedBrowser(
      "com.chrome.beta",
      setOf(
        "DA:63:3D:34:B6:9E:63:AE:21:03:B4:9D:53:CE:05:2F:C5:F7:F3:C5:3A:AB:94:FD:C2:A2:08:BD:FD:14:24:9C",
        "3D:7A:12:23:01:9A:A3:9D:9E:A0:E3:43:6A:B7:C0:89:6B:FB:4F:B6:79:F4:DE:5F:E7:C2:3F:32:6C:8F:99:4A",
      ),
    ),
    TrustedBrowser(
      "com.chrome.dev",
      setOf(
        "90:44:EE:5F:EE:4B:BC:5E:21:DD:44:66:54:31:C4:EB:1F:1F:71:A3:27:16:A0:BC:92:7B:CB:B3:92:33:CA:BF",
        "3D:7A:12:23:01:9A:A3:9D:9E:A0:E3:43:6A:B7:C0:89:6B:FB:4F:B6:79:F4:DE:5F:E7:C2:3F:32:6C:8F:99:4A",
      ),
    ),
    TrustedBrowser(
      "com.chrome.canary",
      setOf("20:19:DF:A1:FB:23:EF:BF:70:C5:BC:D1:44:3C:5B:EA:B0:4F:3F:2F:F4:36:6E:9A:C1:E3:45:76:39:A2:4C:FC"),
    ),
    TrustedBrowser(
      "org.mozilla.firefox",
      setOf("A7:8B:62:A5:16:5B:44:94:B2:FE:AD:9E:76:A2:80:D2:2D:93:7F:EE:62:51:AE:CE:59:94:46:B2:EA:31:9B:04"),
    ),
    TrustedBrowser(
      "org.mozilla.firefox_beta",
      setOf("A7:8B:62:A5:16:5B:44:94:B2:FE:AD:9E:76:A2:80:D2:2D:93:7F:EE:62:51:AE:CE:59:94:46:B2:EA:31:9B:04"),
    ),
    TrustedBrowser(
      "org.mozilla.fenix",
      setOf("50:04:77:90:88:E7:F9:88:D5:BC:5C:C5:F8:79:8F:EB:F4:F8:CD:08:4A:1B:2A:46:EF:D4:C8:EE:4A:EA:F2:11"),
    ),
    TrustedBrowser(
      "com.microsoft.emmx",
      setOf("01:E1:99:97:10:A8:2C:27:49:B4:D5:0C:44:5D:C8:5D:67:0B:61:36:08:9D:0A:76:6A:73:82:7C:82:A1:EA:C9"),
    ),
    TrustedBrowser(
      "com.brave.browser",
      setOf("9C:2D:B7:05:13:51:5F:DB:FB:BC:58:5B:3E:DF:3D:71:23:D4:DC:67:C9:4F:FD:30:63:61:C1:D7:9B:BF:18:AC"),
    ),
    TrustedBrowser(
      "com.duckduckgo.mobile.android",
      setOf("BB:7B:B3:1C:57:3C:46:A1:DA:7F:C5:C5:28:A6:AC:F4:32:10:84:56:FE:EC:50:81:0C:7F:33:69:4E:B3:D2:D4"),
    ),
    TrustedBrowser(
      "com.sec.android.app.sbrowser",
      setOf("34:DF:0E:7A:9F:1C:F1:89:2E:45:C0:56:B4:97:3C:D8:1C:CF:14:8A:40:50:D1:1A:EA:4A:C5:A6:5F:90:0A:42"),
    ),
    TrustedBrowser(
      "com.opera.browser",
      setOf("5D:6A:FB:F8:7F:65:2A:F0:46:47:AD:A0:DF:63:4C:F2:23:70:90:0B:16:4B:09:D5:0B:D2:3A:A2:CB:52:85:B8"),
    ),
  )

  fun find(packageName: String, list: List<TrustedBrowser> = browsers): TrustedBrowser? =
    list.firstOrNull { it.packageName == packageName }

  /**
   * Whether [packageName], signed with the certificates [digests] (SHA-256, hex, any case, colons
   * allowed), is a trusted browser. A browser with listed digests needs one of them.
   */
  fun isTrusted(packageName: String, digests: Collection<String>, list: List<TrustedBrowser> = browsers): Boolean {
    val browser = find(packageName, list) ?: return false
    if (browser.certificateDigests.isEmpty()) return true
    val presented = digests.map(::normalizeDigest).toSet()
    return browser.certificateDigests.any { normalizeDigest(it) in presented }
  }

  fun normalizeDigest(digest: String): String = digest.replace(":", "").trim().lowercase(Locale.ROOT)

  /**
   * The privileged-browser allow-list Credential Manager checks an origin against
   * (`CallingAppInfo.getOrigin`). Only browsers with a verified digest can be listed: the format
   * needs signatures, so a package name alone is not representable, and a browser that is not
   * listed gets no origin (its credential requests then fail closed).
   */
  fun privilegedAllowlistJson(list: List<TrustedBrowser> = browsers): String {
    val entries = org.json.JSONArray()
    for (browser in list.filter { it.certificateDigests.isNotEmpty() }) {
      val signatures = org.json.JSONArray()
      for (digest in browser.certificateDigests) {
        signatures.put(
          org.json.JSONObject()
            .put("build", "release")
            .put("cert_fingerprint_sha256", normalizeDigest(digest).chunked(2).joinToString(":").uppercase(Locale.ROOT)),
        )
      }
      entries.put(
        org.json.JSONObject()
          .put("type", "android")
          .put("info", org.json.JSONObject().put("package_name", browser.packageName).put("signatures", signatures)),
      )
    }
    return org.json.JSONObject().put("allow", entries).toString()
  }
}

/** Works out the caller of a request from what the system reports. */
object CallerResolver {
  private val HOST = Regex("^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$")

  /**
   * The caller of a fill, save or credential request. A web domain counts only when the reporting
   * app is a trusted browser: any other app is the caller itself, whatever domain its views claim.
   * A trusted browser's domain that isn't a host is ignored too (the browser is then the caller).
   */
  fun resolve(
    activityPackage: String,
    activityDigests: Collection<String>,
    webScheme: String?,
    webDomain: String?,
    browsers: List<TrustedBrowser> = BrowserAllowList.browsers,
  ): Caller {
    if (webDomain.isNullOrBlank() || !BrowserAllowList.isTrusted(activityPackage, activityDigests, browsers)) {
      return Caller.App(activityPackage)
    }
    val host = validHost(webDomain) ?: return Caller.App(activityPackage)
    val scheme = if (webScheme.equals("http", ignoreCase = true)) "http" else "https"
    return Caller.Web(activityPackage, scheme, host)
  }

  /** A host as a browser reports it (`login.example.com`), lowercase; `null` when it is not a host. */
  fun validHost(domain: String): String? {
    val host = domain.trim().lowercase(Locale.ROOT).trimEnd('.')
    if (!HOST.matches(host)) return null
    val site = Matching.siteOf("https://$host") ?: return null
    return host.takeIf { site.hostname == it }
  }
}
