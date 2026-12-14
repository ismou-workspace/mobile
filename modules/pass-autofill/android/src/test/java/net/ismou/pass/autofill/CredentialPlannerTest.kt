package net.ismou.pass.autofill

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class CredentialPlannerTest {
  private val bank = Fixtures.login("b1", "Bank", "https://example.com", username = "ada", password = "pw")
  private val site = Fixtures.login(
    "s1",
    "Site",
    "https://login.example.com",
    username = "grace",
    password = "pw2",
    passkeys = listOf(Fixtures.passkey("example.com", credentialId = "c-root")),
  )
  private val other = Fixtures.login(
    "o1",
    "Other",
    "https://other.org",
    username = "x",
    password = "y",
    passkeys = listOf(Fixtures.passkey("other.org", credentialId = "c-other")),
  )

  @Test
  fun aPasskeyNeedsAWebPageWhoseOriginTheRpIdCovers() {
    assertTrue(CredentialPlanner.passkeyAllowed("example.com", Fixtures.web("example.com")))
    assertTrue(CredentialPlanner.passkeyAllowed("example.com", Fixtures.web("login.example.com")))
    // The rpId must be the origin's host or a domain above it, never a page's sub-domain.
    assertFalse(CredentialPlanner.passkeyAllowed("login.example.com", Fixtures.web("example.com")))
    assertFalse(CredentialPlanner.passkeyAllowed("example.com", Fixtures.web("other.org")))
    // A public suffix is never an rpId.
    assertFalse(CredentialPlanner.passkeyAllowed("com", Fixtures.web("example.com")))
  }

  @Test
  fun anAppGetsNoPasskeyUntilDigitalAssetLinksAreVerified() {
    assertFalse(CredentialPlanner.passkeyAllowed("example.com", Caller.App("com.example.bank")))
    val entries = CredentialPlanner.planGet(
      Caller.App("com.example.bank"), listOf(site), locked = false, wantPasswords = true, wantPasskeys = true, requestedRpId = "example.com",
    )
    assertTrue(entries.none { it is CredentialEntry.Passkey })
  }

  @Test
  fun aLockedProviderOffersOnlyTheUnlock() {
    val entries = CredentialPlanner.planGet(Fixtures.web(), listOf(bank, site), locked = true, wantPasswords = true, wantPasskeys = true, requestedRpId = "example.com")
    assertEquals(listOf<CredentialEntry>(CredentialEntry.Authenticate), entries)
  }

  @Test
  fun passkeysComeFirstThenPasswordsBestMatchFirstThenThePickerLast() {
    // The login of the same host (score 2) before the login of the same domain (score 1).
    val entries = CredentialPlanner.planGet(Fixtures.web("login.example.com"), listOf(bank, site), locked = false, wantPasswords = true, wantPasskeys = true, requestedRpId = "example.com")
    assertEquals(
      listOf(
        CredentialEntry.Passkey("s1", "c-root", "example.com", "Site", "ada"),
        CredentialEntry.Password("s1", "Site", "grace"),
        CredentialEntry.Password("b1", "Bank", "ada"),
        CredentialEntry.OpenPicker,
      ),
      entries,
    )
  }

  @Test
  fun thePasskeyOfTheRequestedRpIdComesFirst() {
    // Both rpIds cover the page's origin; the vault lists the other one first.
    val a = Fixtures.login("a", "A", "https://login.example.com", passkeys = listOf(Fixtures.passkey("login.example.com", credentialId = "c-sub")))
    val b = Fixtures.login("b", "B", "https://example.com", passkeys = listOf(Fixtures.passkey("example.com", credentialId = "c-root")))
    val entries = CredentialPlanner.planGet(Fixtures.web("login.example.com"), listOf(a, b), locked = false, wantPasswords = false, wantPasskeys = true, requestedRpId = "example.com")
    assertEquals(listOf("c-root", "c-sub"), entries.filterIsInstance<CredentialEntry.Passkey>().map { it.credentialId })
  }

  @Test
  fun aRequestForPasswordsOnlyGivesNoPasskey() {
    val entries = CredentialPlanner.planGet(Fixtures.web("login.example.com"), listOf(site), locked = false, wantPasswords = true, wantPasskeys = false, requestedRpId = null)
    assertTrue(entries.none { it is CredentialEntry.Passkey })
    assertEquals(CredentialEntry.OpenPicker, entries.last())
  }

  @Test
  fun aTrashedLoginGivesNoEntry() {
    val trashed = Fixtures.login("t", "Gone", "https://login.example.com", username = "z", password = "p", trashed = true)
    val entries = CredentialPlanner.planGet(Fixtures.web("login.example.com"), listOf(trashed), locked = false, wantPasswords = true, wantPasskeys = true, requestedRpId = null)
    assertEquals(listOf<CredentialEntry>(CredentialEntry.OpenPicker), entries)
  }

  @Test
  fun aCreateIsSavedInAnItemThePersonPicks() {
    assertEquals(
      listOf<CredentialEntry>(CredentialEntry.Save(PickKind.LOGIN)),
      CredentialPlanner.planCreate(Caller.App("com.example.bank"), locked = false, kind = PickKind.LOGIN, rpId = null),
    )
    assertEquals(
      listOf<CredentialEntry>(CredentialEntry.Authenticate),
      CredentialPlanner.planCreate(Fixtures.web(), locked = true, kind = PickKind.PASSKEY, rpId = "example.com"),
    )
  }

  @Test
  fun aPasskeyCreationNeedsTheRpIdTheCallerMayUse() {
    assertEquals(
      listOf<CredentialEntry>(CredentialEntry.Save(PickKind.PASSKEY)),
      CredentialPlanner.planCreate(Fixtures.web("login.example.com"), locked = false, kind = PickKind.PASSKEY, rpId = "example.com"),
    )
    assertTrue(CredentialPlanner.planCreate(Fixtures.web("example.com"), locked = false, kind = PickKind.PASSKEY, rpId = "login.example.com").isEmpty())
    assertTrue(CredentialPlanner.planCreate(Caller.App("com.example.bank"), locked = false, kind = PickKind.PASSKEY, rpId = "example.com").isEmpty())
  }
}
