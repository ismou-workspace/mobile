package net.ismou.pass.autofill

import net.ismou.pass.vault.model.LoginContent
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class AlwaysLinkTest {
  private val login = Fixtures.login(
    "l1",
    "Bank",
    "https://bank.example.com",
    username = "ada",
    password = "s3cret",
    email = "ada@example.org",
  ).content as LoginContent

  @Test
  fun anAppGetsItsExactAndroidAddressAdded() {
    val linked = AlwaysLink.withLink(login, Caller.App("com.example.bank"))!!
    assertEquals(listOf("https://bank.example.com", "androidapp://com.example.bank"), linked.urls)
  }

  @Test
  fun onlyTheAddressesChange() {
    val linked = AlwaysLink.withLink(login, Caller.App("com.example.bank"))!!
    assertEquals(login.common, linked.common)
    assertEquals(login.username, linked.username)
    assertEquals(login.email, linked.email)
    assertEquals(login.password, linked.password)
    assertEquals(login.totp, linked.totp)
    assertEquals(login.passkeys, linked.passkeys)
    assertEquals(login.passwordHistory, linked.passwordHistory)
    assertEquals(login.extra.toString(), linked.extra.toString())
  }

  @Test
  fun anAppAlreadyLinkedIsNotLinkedAgain() {
    val already = login.copy(urls = listOf("androidapp://com.example.bank"))
    assertNull(AlwaysLink.withLink(already, Caller.App("com.example.bank")))
  }

  @Test
  fun aWebPageIsLinkedByItsOrigin() {
    val linked = AlwaysLink.withLink(login.copy(urls = emptyList()), Fixtures.web("login.example.com"))!!
    assertEquals(listOf("https://login.example.com"), linked.urls)
  }

  @Test
  fun aPageOfTheSameSiteIsAlreadyLinked() {
    assertNull(AlwaysLink.withLink(login, Fixtures.web("bank.example.com")))
  }

  @Test
  fun aWebLinkDoesNotCountAsAnAppLink() {
    val linked = AlwaysLink.withLink(login, Caller.App("com.example.bank"))!!
    assertEquals(false, AlwaysLink.isLinked(login.urls, Caller.App("com.example.bank")))
    assertEquals(true, AlwaysLink.isLinked(linked.urls, Caller.App("com.example.bank")))
  }

  @Test
  fun theAddressWrittenIsTheCallersOwn() {
    assertEquals("androidapp://com.example.bank", AlwaysLink.addressOf(Caller.App("com.example.bank")))
    assertEquals("https://login.example.com", AlwaysLink.addressOf(Fixtures.web("login.example.com")))
  }
}
