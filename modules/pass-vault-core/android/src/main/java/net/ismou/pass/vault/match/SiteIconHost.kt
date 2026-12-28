package net.ismou.pass.vault.match

import net.ismou.pass.vault.model.ItemType
import net.ismou.pass.vault.model.SiteTargets

/**
 * Which host's icon an item shows (`siteIconHostOf` / `isSiteIconHost` in pass/contracts/src/vault/matching.ts).
 * An icon is fetched from the server for a public host name only: never an IP address, a port, a local
 * name, or anything with a capital letter.
 */
object SiteIconHost {
  private val HOST = Regex("^[a-z0-9.-]+$")
  private val IPV4 = Regex("^\\d{1,3}(\\.\\d{1,3}){3}$")

  /** Whether [host] is a name under a known public suffix (`login.example.com`, `a.github.io`). */
  fun isSiteIconHost(host: String): Boolean {
    if (host.length > 253 || !HOST.matches(host)) return false
    if (IPV4.matches(host) || host.startsWith('.') || host.endsWith('.') || host.contains("..")) return false
    return RegistrableDomain.of(host) != null
  }

  /** The host whose icon [item] shows: a login's first web address's, when that host is a public name; else `null`. */
  fun hostOf(item: SiteTargets): String? {
    if (item.kind != ItemType.LOGIN) return null
    for (url in item.urls) {
      val host = Matching.siteOf(url)?.hostname ?: continue
      return if (isSiteIconHost(host)) host else null
    }
    return null
  }
}
