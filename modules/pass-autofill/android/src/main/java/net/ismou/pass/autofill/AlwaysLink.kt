package net.ismou.pass.autofill

import net.ismou.pass.vault.match.AppTarget
import net.ismou.pass.vault.match.Matching
import net.ismou.pass.vault.model.LoginContent

/**
 * The "always" choice: the caller becomes one of the item's addresses, so the item is offered to it
 * next time. Only `urls` changes; everything else of the login stays as it was.
 */
object AlwaysLink {
  /** The address written for [caller]: `androidapp://<package>` for an app, the origin for a web page. */
  fun addressOf(caller: Caller): String = when (caller) {
    is Caller.App -> AppTarget.SCHEME + caller.packageName
    is Caller.Web -> caller.origin
  }

  /** Whether an item with these addresses already goes to [caller] (the link is then not offered). */
  fun isLinked(urls: List<String>, caller: Caller): Boolean = when (caller) {
    is Caller.App -> AppTarget.matchApp(urls, caller.packageName)
    is Caller.Web -> Matching.matchLogin(urls, caller.origin) == 2
  }

  /** The login with the caller's address added, or `null` when it is linked already (nothing to write). */
  fun withLink(content: LoginContent, caller: Caller): LoginContent? =
    if (isLinked(content.urls, caller)) null else content.copy(urls = content.urls + addressOf(caller))
}
