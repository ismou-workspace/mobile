package net.ismou.pass.vault.match

import com.google.common.net.InternetDomainName
import net.ismou.pass.vault.model.DecryptedItem
import net.ismou.pass.vault.model.LoginContent
import java.net.URI
import java.net.URISyntaxException
import java.util.Locale

/** A web address, as matching compares it (`Site` in matching.ts). */
data class Site(
  /** `login.example.com`. */
  val hostname: String,
  /** The port the URL names, `-1` when it is the default of its scheme (as the URL's `port` is empty then). */
  val port: Int,
  /** The registrable domain (`example.com`), `null` for an IP address or a local name. */
  val domain: String?,
  /** The domain without its public suffix (`example`). */
  val name: String,
  /** Over HTTPS, or on this machine, where HTTP is no risk. */
  val secure: Boolean,
)

/** A login that matches a page, with its score (2 the same host, 1 the same registrable domain). */
data class Candidate(val item: DecryptedItem, val score: Int)

/**
 * The registrable domain of a host, with private suffixes too (`a.github.io` and `b.github.io` are
 * different sites), from Guava's public suffix list (`InternetDomainName`). That list is a snapshot
 * of the PSL taken with the Guava release, where the web's `tldts` ships its own: they agree on the
 * suffixes that matter here, and differ only on a suffix added since.
 */
object RegistrableDomain {
  /** `example.com` for `login.example.com`; `null` for a public suffix, a local name, an IP or a name Guava refuses. */
  fun of(host: String): String? {
    val name = try {
      InternetDomainName.from(host)
    } catch (error: IllegalArgumentException) {
      return null
    }
    if (!name.isUnderPublicSuffix) return null
    return try {
      name.topPrivateDomain().toString()
    } catch (error: IllegalStateException) {
      null
    }
  }
}

/**
 * `androidapp://<package>` addresses: the Android app a login signs in to (the form Bitwarden exports).
 * The rules are matching.ts's `appOf` and `matchApp`: an exact lowercase scheme, then dot-separated
 * Java identifiers, at least two segments, no reserved word as a segment. Matching is exact.
 */
object AppTarget {
  const val SCHEME = "androidapp://"

  private val SEGMENT = Regex("^[A-Za-z_][A-Za-z0-9_]*$")

  private val RESERVED = setOf(
    "abstract", "assert", "boolean", "break", "byte", "case", "catch", "char", "class", "const",
    "continue", "default", "do", "double", "else", "enum", "extends", "final", "finally", "float",
    "for", "goto", "if", "implements", "import", "instanceof", "int", "interface", "long", "native",
    "new", "package", "private", "protected", "public", "return", "short", "static", "strictfp",
    "super", "switch", "synchronized", "this", "throw", "throws", "transient", "try", "void",
    "volatile", "while", "true", "false", "null", "_",
  )

  /** A package name: dot-separated Java identifiers, at least two segments (`net.example.app`). */
  fun isPackageName(name: String): Boolean {
    val segments = name.split('.')
    return segments.size >= 2 && segments.all { SEGMENT.matches(it) && it !in RESERVED }
  }

  /** The package an `androidapp://` address names, `null` for anything else (or an invalid name). */
  fun appOf(address: String): String? {
    val value = address.trim()
    if (!value.startsWith(SCHEME)) return null
    val name = value.substring(SCHEME.length)
    return if (isPackageName(name)) name else null
  }

  /** Whether one of a login's addresses names the app of [packageName] (exact). */
  fun matchApp(urls: List<String>, packageName: String): Boolean =
    isPackageName(packageName) && urls.any { appOf(it) == packageName }
}

/** How saved addresses match a page (matching.ts): the web sites, and the Android apps. */
object Matching {
  private val SCHEME = Regex("^[a-z][a-z0-9+.-]*://", RegexOption.IGNORE_CASE)
  private val IPV4 = Regex("^\\d{1,3}(\\.\\d{1,3}){3}$")

  /**
   * The site of an address people typed or a page's (`example.com`, `https://…`), `null` for anything
   * but the web (an `androidapp://` address included).
   */
  fun siteOf(address: String): Site? {
    val value = address.trim()
    if (value.isEmpty()) return null
    // `localhost:3000` has no scheme: only `scheme://` names one.
    val withScheme = if (SCHEME.containsMatchIn(value)) value else "https://$value"
    val uri = try {
      URI(withScheme)
    } catch (error: URISyntaxException) {
      return null
    }
    val scheme = uri.scheme?.lowercase(Locale.ROOT) ?: return null
    if (scheme != "https" && scheme != "http") return null
    val hostname = uri.host?.lowercase(Locale.ROOT)?.takeIf { it.isNotEmpty() } ?: return null
    val isIp = hostname.startsWith("[") || IPV4.matches(hostname)
    val defaultPort = if (scheme == "https") 443 else 80
    val explicitPort = uri.port
    val port = if (explicitPort == -1 || explicitPort == defaultPort) -1 else explicitPort
    val domain = if (isIp) null else RegistrableDomain.of(hostname)
    return Site(
      hostname = hostname,
      port = port,
      domain = domain,
      name = domain?.substringBefore('.') ?: hostname,
      secure = scheme == "https" || isIp || hostname == "localhost" || hostname.endsWith(".localhost"),
    )
  }

  /**
   * How well a saved address matches a page: 2 the same host and port, 1 the same registrable domain
   * (`login.example.com` for `example.com`), 0 not at all (an HTTPS login on an HTTP page included).
   * Apps: an `androidapp://` page matches only the same package (2). Web and app never match.
   */
  fun matchSite(saved: String, page: String): Int {
    val savedApp = AppTarget.appOf(saved)
    val pageApp = AppTarget.appOf(page)
    if (savedApp != null || pageApp != null) return if (savedApp != null && savedApp == pageApp) 2 else 0
    val a = siteOf(saved) ?: return 0
    val b = siteOf(page) ?: return 0
    // A login of an HTTPS site never goes to a page over plain HTTP: anyone on the way reads it.
    if (a.secure && !b.secure) return 0
    if (a.hostname == b.hostname) return if (a.port == b.port) 2 else 0
    return if (a.domain != null && a.domain == b.domain) 1 else 0
  }

  /** How well a login matches a page: its best address (0 when none matches). */
  fun matchLogin(urls: List<String>, page: String): Int {
    var best = 0
    for (url in urls) best = maxOf(best, matchSite(url, page))
    return best
  }

  /**
   * The logins that match a page, best first (ties keep the order of [items]: the vault's order).
   * The trash is skipped, and so is anything that isn't a login.
   */
  fun rankLogins(items: List<DecryptedItem>, page: String): List<Candidate> =
    items
      .mapNotNull { item ->
        val content = item.content
        if (item.trashedAt != null || content !is LoginContent) return@mapNotNull null
        val score = matchLogin(content.urls, page)
        if (score > 0) Candidate(item, score) else null
      }
      .sortedByDescending { it.score }
}
