package net.ismou.notifications

import java.net.URI

/** Where a tap on a notification may lead: the server it came from, or an app of the same site. */
object NotificationLinks {
  /** [url] if it is on the same site as [server], else the server's home. */
  fun safe(url: String, server: String): String {
    val asked = parsed(url)
    val own = parsed(server)
    return if (asked != null && own != null && sameSite(asked, own)) url else server
  }

  private fun parsed(address: String): URI? =
    runCatching { URI(address) }.getOrNull()?.takeIf { it.host != null && it.userInfo == null }

  private fun sameSite(asked: URI, own: URI): Boolean {
    if (!asked.scheme.equals(own.scheme, ignoreCase = true)) return false
    val host = asked.host.lowercase()
    val home = own.host.lowercase()
    // At an IP address the apps differ by their port only.
    if (home.all { it.isDigit() || it == '.' } || home.startsWith("[")) return host == home
    return host == home || host.endsWith(".$home")
  }

  /** The link that opens an Artemis notification in the Artemis app, with what its address names. */
  fun inArtemis(url: String): String {
    val query = parsed(url)?.rawQuery
    return if (query == null) "ismou-artemis:///" else "ismou-artemis:///?$query"
  }
}
