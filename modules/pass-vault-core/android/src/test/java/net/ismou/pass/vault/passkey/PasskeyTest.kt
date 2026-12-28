package net.ismou.pass.vault.passkey

import net.ismou.pass.vault.PassVaultException
import net.ismou.pass.vault.TestSupport
import net.ismou.pass.vault.crypto.Base64Url
import net.ismou.pass.vault.model.Passkey
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test
import java.security.KeyFactory
import java.security.Signature
import java.security.interfaces.ECPublicKey
import java.security.spec.X509EncodedKeySpec

class PasskeyTest {
  private val vectors = TestSupport.resource("passkey-vectors.json")
  private val passkeyVector = vectors.getJSONObject("passkey")

  private fun publicKeyOf(spki: ByteArray): ECPublicKey =
    KeyFactory.getInstance("EC").generatePublic(X509EncodedKeySpec(spki)) as ECPublicKey

  private fun verifies(spki: ByteArray, signatureDer: ByteArray, signed: ByteArray): Boolean =
    Signature.getInstance("SHA256withECDSA").run {
      initVerify(publicKeyOf(spki))
      update(signed)
      verify(signatureDer)
    }

  @Test
  fun theRpIdRuleIsTheExtensionsRule() {
    val rows = vectors.getJSONArray("rpIdAllowed")
    for (i in 0 until rows.length()) {
      val row = rows.getJSONObject(i)
      assertEquals(
        "${row.getString("rpId")} for ${row.getString("origin")}",
        row.getBoolean("allowed"),
        WebAuthn.rpIdAllowed(row.getString("rpId"), row.getString("origin")),
      )
    }
  }

  @Test
  fun aPasskeyMadeByTheExtensionHasTheSameAuthenticatorDataAndAttestation() {
    val key = publicKeyOf(Base64Url.decode(passkeyVector.getString("publicKeySpkiB64")))
    val credentialId = Base64Url.decode(passkeyVector.getJSONObject("passkey").getString("credentialId"))
    val cose = WebAuthn.coseEs256Key(WebAuthn.coordinate(key.w.affineX), WebAuthn.coordinate(key.w.affineY))
    val authenticatorData = WebAuthn.creationAuthenticatorData(passkeyVector.getString("rpId"), credentialId, cose)

    assertArrayEquals(Base64Url.decode(passkeyVector.getString("createAuthenticatorDataB64")), authenticatorData)
    assertArrayEquals(Base64Url.decode(passkeyVector.getString("createAttestationObjectB64")), WebAuthn.attestationObject(authenticatorData))
    assertArrayEquals(
      Base64Url.decode(passkeyVector.getString("createClientDataJSONB64")),
      WebAuthn.clientData("webauthn.create", passkeyVector.getString("challenge"), passkeyVector.getString("origin")),
    )
    // The layout: rpIdHash (32), flags (UP|UV|BE|BS|AT = 0x5d), counter (0), AAGUID (16), length, credential id, COSE key.
    assertEquals(0x5d, authenticatorData[32].toInt() and 0xff)
    assertArrayEquals(ByteArray(4), authenticatorData.copyOfRange(33, 37))
    assertArrayEquals(Base64Url.decode(WebAuthn.AAGUID_BASE64URL), authenticatorData.copyOfRange(37, 53))
    assertEquals(credentialId.size, ((authenticatorData[53].toInt() and 0xff) shl 8) or (authenticatorData[54].toInt() and 0xff))
  }

  @Test
  fun anAssertionHasTheRecordedBytesAndAVerifiableSignature() {
    val assertion = passkeyVector.getJSONObject("assertion")
    val spki = Base64Url.decode(passkeyVector.getString("publicKeySpkiB64"))
    val rpId = passkeyVector.getString("rpId")
    val authenticatorData = WebAuthn.assertionAuthenticatorData(rpId)
    val clientData = WebAuthn.clientData("webauthn.get", passkeyVector.getString("challenge"), passkeyVector.getString("origin"))
    assertArrayEquals(Base64Url.decode(assertion.getString("authenticatorData")), authenticatorData)
    assertArrayEquals(Base64Url.decode(assertion.getString("clientDataJSON")), clientData)
    // Signed data: authenticatorData || SHA-256(clientDataJSON); the signature is DER.
    val signed = authenticatorData + WebAuthn.sha256(clientData)
    assertTrue(verifies(spki, Base64Url.decode(assertion.getString("signature")), signed))
    assertFalse(verifies(spki, Base64Url.decode(assertion.getString("signature")), signed + byteArrayOf(0)))
  }

  @Test
  fun aNewPasskeyCreatedAndAssertedVerifiesWithItsPublicKey() {
    val authenticator = PassPasskeyAuthenticator()
    val created = authenticator.create(
      CreatePasskeyRequest(
        rpId = "example.com",
        rpName = "Example",
        origin = "https://login.example.com",
        challenge = "Y2hhbGxlbmdl",
        userId = "dXNlcg",
        userName = "ismael",
        userDisplayName = "Ismael",
      ),
      nowMs = 1_764_547_200_000L,
    )
    assertEquals("2025-12-01T00:00:00.000Z", created.passkey.createdAt)
    assertEquals(-7, created.passkey.algorithm)
    assertEquals(0, created.passkey.counter)

    val assertion = authenticator.assert(created.passkey, AssertPasskeyRequest("https://login.example.com", "Y2hhbGxlbmdl"))
    val authenticatorData = Base64Url.decode(assertion.authenticatorData)
    val clientData = Base64Url.decode(assertion.clientDataJson)
    val spki = Base64Url.decode(created.publicKey)
    assertTrue(verifies(spki, Base64Url.decode(assertion.signature), authenticatorData + WebAuthn.sha256(clientData)))
    assertEquals(created.passkey.credentialId, assertion.credentialId)
  }

  @Test
  fun aSiteMayNotUseAPasskeyOfAnotherDomain() {
    val authenticator = PassPasskeyAuthenticator()
    assertThrows(PassVaultException::class.java) {
      authenticator.create(
        CreatePasskeyRequest("example.com", "Example", "https://evil-example.org", "Y2hhbGxlbmdl", "dXNlcg", "u", "U"),
        0L,
      )
    }
    val passkey = Passkey(credentialId = "AAAA", rpId = "example.com", privateKey = "AAAA", createdAt = TestSupport.NOW)
    assertThrows(PassVaultException::class.java) {
      authenticator.assert(passkey, AssertPasskeyRequest("https://example.org", "Y2hhbGxlbmdl"))
    }
  }

  @Test
  fun theCborEncodingIsTheShortestForm() {
    assertArrayEquals(TestSupport.hex("a163666d74646e6f6e65"), Cbor.encode(linkedMapOf<Any, Any>("fmt" to "none")))
    assertArrayEquals(TestSupport.hex("26"), Cbor.encode(-7))
    assertArrayEquals(TestSupport.hex("1818"), Cbor.encode(24))
    assertArrayEquals(TestSupport.hex("1903e8"), Cbor.encode(1000))
    assertArrayEquals(TestSupport.hex("5818" + "00".repeat(24)), Cbor.encode(ByteArray(24)))
    assertArrayEquals(TestSupport.hex("a20102" + "2003"), Cbor.encode(linkedMapOf<Any, Any>(1 to 2, -1 to 3)))
  }
}
