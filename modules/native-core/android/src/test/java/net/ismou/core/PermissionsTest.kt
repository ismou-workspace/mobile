package net.ismou.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class PermissionsTest {
  @Test
  fun `a first sign-in asks for the refresh token only`() {
    assertEquals("openid offline_access", Permissions.authorizationScope(emptyList(), emptyList()))
  }

  @Test
  fun `a step-up asks for what was granted plus what is requested, once each`() {
    val scope =
      Permissions.authorizationScope(
        granted = listOf("account:read"),
        requested = listOf("account:read", "contacts.contact:read", "contacts.contact:write"),
      )
    assertEquals(
      "openid offline_access account:read contacts.contact:read contacts.contact:write",
      scope,
    )
  }

  @Test
  fun `the permissions of a scope leave the OpenID scopes out`() {
    assertEquals(listOf("account:read"), Permissions.permissionsOf("openid offline_access account:read"))
    assertEquals(emptyList<String>(), Permissions.permissionsOf("openid offline_access"))
    assertEquals(emptyList<String>(), Permissions.permissionsOf(null))
  }

  @Test
  fun `parse splits on spaces and drops empty and repeated words`() {
    assertEquals(listOf("a", "b"), Permissions.parse("  a  b a "))
    assertEquals(emptyList<String>(), Permissions.parse(""))
    assertEquals(emptyList<String>(), Permissions.parse(null))
  }

  @Test
  fun `missing lists what the held permissions lack, each once`() {
    val needed = listOf("contacts.contact:read", "contacts.contact:write", "contacts.contact:write")
    assertEquals(
      listOf("contacts.contact:write"),
      Permissions.missing(needed, listOf("contacts.contact:read")),
    )
    assertEquals(needed.distinct(), Permissions.missing(needed, emptyList()))
    assertEquals(emptyList<String>(), Permissions.missing(needed, needed))
  }

  @Test
  fun `consent is required when any needed permission is not held`() {
    assertTrue(Permissions.consentRequired(listOf("account:read"), emptyList()))
    assertTrue(
      Permissions.consentRequired(
        listOf("contacts.contact:read", "contacts.contact:write"),
        listOf("contacts.contact:read"),
      ),
    )
    assertFalse(Permissions.consentRequired(listOf("account:read"), listOf("account:read", "other")))
    assertFalse(Permissions.consentRequired(emptyList(), emptyList()))
  }

  @Test
  fun `each app has its own scope, and Pass asks for the account only`() {
    assertEquals(TokenScope.PASS, TokenScope.fromAuthTokenType("pass"))
    assertEquals("pass", TokenScope.PASS.audience)
    assertEquals(listOf("account:read"), TokenScope.PASS.permissions)
    assertNull(TokenScope.ARTEMIS.audience)
    assertEquals(listOf("account:read", "artemis:use"), TokenScope.ARTEMIS.permissions)
    assertNull(TokenScope.CONTACTS.audience)
    assertEquals(
      listOf("contacts.contact:read", "contacts.contact:write"),
      TokenScope.CONTACTS.permissions,
    )
    assertNull(TokenScope.fromAuthTokenType("unknown"))
  }

  @Test
  fun `Pass is an Ismou app the Ismou app may send people back to`() {
    assertTrue("net.ismou.pass" in IsmouApps.APP_PACKAGES)
    assertTrue("net.ismou.artemis" in IsmouApps.APP_PACKAGES)
    assertFalse("net.ismou.workspace" in IsmouApps.APP_PACKAGES)
  }

  @Test
  fun `a stored session round-trips with the permissions it was opened for`() {
    val session = StoredSession("tok.en", 1_000L, listOf("account:read", "contacts.contact:read"))
    assertEquals(session, StoredSession.decode(session.encode()))
    val none = StoredSession("tok", 1_000L, emptyList())
    assertEquals(none, StoredSession.decode(none.encode()))
  }

  @Test
  fun `a session stored in an older format, or none, is not a session`() {
    assertNull(StoredSession.decode(null))
    assertNull(StoredSession.decode("1000 token"))
    assertNull(StoredSession.decode("abc account:read tok"))
    assertNull(StoredSession.decode("1000 account:read "))
  }

  @Test
  fun `a stored session holds only while it lasts and covers every permission asked`() {
    val session = StoredSession("tok", 2_000L, listOf("account:read"))
    assertTrue(StoredSession.valid(session, listOf("account:read"), now = 1_000L))
    assertTrue(StoredSession.valid(session, emptyList(), now = 1_000L))
    assertFalse(StoredSession.valid(session, listOf("account:read"), now = 2_000L))
    assertFalse(StoredSession.valid(session, listOf("account:read", "contacts.contact:read"), now = 1_000L))
    assertFalse(StoredSession.valid(null, emptyList(), now = 1_000L))
  }
}
