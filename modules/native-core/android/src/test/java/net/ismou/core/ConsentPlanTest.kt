package net.ismou.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class ConsentPlanTest {
  @Test
  fun `without an account, the first sign-in comes first, whatever is asked`() {
    assertEquals(ConsentPlan.Decision.SignIn, ConsentPlan.decide(false, emptyList(), TokenScope.PASS))
    assertEquals(ConsentPlan.Decision.SignIn, ConsentPlan.decide(false, emptyList(), null))
  }

  @Test
  fun `a permission the account granted returns at once, with no browser`() {
    assertEquals(
      ConsentPlan.Decision.AlreadyGranted,
      ConsentPlan.decide(true, listOf("account:read", "other"), TokenScope.PASS),
    )
    assertEquals(
      ConsentPlan.Decision.AlreadyGranted,
      ConsentPlan.decide(
        true,
        listOf("contacts.contact:read", "contacts.contact:write"),
        TokenScope.CONTACTS,
      ),
    )
  }

  @Test
  fun `a request naming no scope has nothing to allow`() {
    assertEquals(ConsentPlan.Decision.AlreadyGranted, ConsentPlan.decide(true, emptyList(), null))
  }

  @Test
  fun `a permission missing from the grant is authorized for the scope`() {
    assertEquals(
      ConsentPlan.Decision.Authorize(TokenScope.PASS),
      ConsentPlan.decide(true, emptyList(), TokenScope.PASS),
    )
    // Only one of the two contacts permissions held: the consent asks for the scope, whole.
    assertEquals(
      ConsentPlan.Decision.Authorize(TokenScope.CONTACTS),
      ConsentPlan.decide(true, listOf("contacts.contact:read"), TokenScope.CONTACTS),
    )
  }

  @Test
  fun `a return to an Ismou app is kept, anything else is dropped`() {
    assertEquals("net.ismou.pass", ConsentPlan.returnTo("net.ismou.pass"))
    assertEquals("net.ismou.artemis", ConsentPlan.returnTo("net.ismou.artemis"))
    assertNull(ConsentPlan.returnTo("net.ismou.workspace"))
    assertNull(ConsentPlan.returnTo("com.example.evil"))
    assertNull(ConsentPlan.returnTo(""))
    assertNull(ConsentPlan.returnTo(null))
  }

  @Test
  fun `a scope is kept only when it is a known one`() {
    assertEquals(TokenScope.PASS, ConsentPlan.scopeOf("pass"))
    assertEquals(TokenScope.CONTACTS, ConsentPlan.scopeOf("contacts"))
    assertNull(ConsentPlan.scopeOf("everything"))
    assertNull(ConsentPlan.scopeOf(null))
  }
}
