package net.ismou.pass.autofill

import net.ismou.pass.vault.passkey.CreatedPasskey
import net.ismou.pass.vault.passkey.PasskeyAssertion
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Test

class PasskeyJsonTest {
  private val origin = "https://login.example.com"

  @Test
  fun aGetRequestNamesItsRpIdAndChallenge() {
    val parsed = PasskeyJson.parseGet("""{"rpId":"example.com","challenge":"Y2hhbGxlbmdl","userVerification":"required"}""", origin)
    assertEquals(PasskeyJson.GetRequest("example.com", "Y2hhbGxlbmdl"), parsed)
  }

  @Test
  fun aGetRequestWithoutAnRpIdUsesTheOriginsHost() {
    val parsed = PasskeyJson.parseGet("""{"challenge":"Y2hhbGxlbmdl"}""", origin)
    assertEquals("login.example.com", parsed.rpId)
  }

  @Test
  fun theRpIdOfARequestIsReadWhenThereIsOne() {
    assertEquals("example.com", PasskeyJson.rpIdOf("""{"rpId":"example.com"}"""))
    assertEquals(null, PasskeyJson.rpIdOf("""{"challenge":"x"}"""))
    assertEquals(null, PasskeyJson.rpIdOf("not json"))
  }

  @Test
  fun aGetRequestWithoutAChallengeIsRefused() {
    assertThrows(IllegalArgumentException::class.java) { PasskeyJson.parseGet("""{"rpId":"example.com"}""", origin) }
  }

  @Test
  fun aCreateRequestReadsItsRpAndUser() {
    val parsed = PasskeyJson.parseCreate(
      """{"challenge":"Y2g","rp":{"id":"example.com","name":"Example"},"user":{"id":"dWlk","name":"ada","displayName":"Ada"}}""",
      origin,
    )
    assertEquals("example.com", parsed.rpId)
    assertEquals("Example", parsed.rpName)
    assertEquals(origin, parsed.origin)
    assertEquals("Y2g", parsed.challenge)
    assertEquals("dWlk", parsed.userId)
    assertEquals("ada", parsed.userName)
    assertEquals("Ada", parsed.userDisplayName)
  }

  @Test
  fun anAssertionIsTheWebAuthnJson() {
    val json = JSONObject(
      PasskeyJson.assertionJson(
        PasskeyAssertion(
          credentialId = "Y3JlZA",
          clientDataJson = "Y2xpZW50",
          authenticatorData = "YXV0aA",
          signature = "c2ln",
          userHandle = "dXNlcg",
        ),
      ),
    )
    assertEquals("Y3JlZA", json.getString("id"))
    assertEquals("Y3JlZA", json.getString("rawId"))
    assertEquals("public-key", json.getString("type"))
    val response = json.getJSONObject("response")
    assertEquals("Y2xpZW50", response.getString("clientDataJSON"))
    assertEquals("YXV0aA", response.getString("authenticatorData"))
    assertEquals("c2ln", response.getString("signature"))
    assertEquals("dXNlcg", response.getString("userHandle"))
  }

  @Test
  fun aCreationCarriesTheKeyAndES256() {
    val json = JSONObject(
      PasskeyJson.creationJson(
        CreatedPasskey(
          passkey = Fixtures.passkey("example.com", credentialId = "Y3JlZA"),
          credentialId = "Y3JlZA",
          clientDataJson = "Y2xpZW50",
          attestationObject = "YXR0",
          authenticatorData = "YXV0aA",
          publicKey = "cHVi",
        ),
      ),
    )
    assertEquals("Y3JlZA", json.getString("id"))
    val response = json.getJSONObject("response")
    assertEquals("cHVi", response.getString("publicKey"))
    assertEquals(-7, response.getInt("publicKeyAlgorithm"))
    assertEquals("internal", response.getJSONArray("transports").getString(0))
    assertEquals("YXR0", response.getString("attestationObject"))
  }
}
