package net.ismou.pass.vault.passkey

import net.ismou.pass.vault.PassVaultException
import net.ismou.pass.vault.crypto.Base64Url
import net.ismou.pass.vault.model.Passkey
import net.ismou.pass.vault.model.Time
import java.security.KeyFactory
import java.security.KeyPairGenerator
import java.security.SecureRandom
import java.security.Signature
import java.security.interfaces.ECPublicKey
import java.security.spec.ECGenParameterSpec
import java.security.spec.PKCS8EncodedKeySpec

/** What a page asks to make: the `navigator.credentials.create` options that matter here. */
data class CreatePasskeyRequest(
  val rpId: String,
  val rpName: String,
  val origin: String,
  /** base64url, as the page gave it. */
  val challenge: String,
  val userId: String,
  val userName: String,
  val userDisplayName: String,
)

/** What a passkey creation answers, all base64url: the vault record to store, and what the page receives. */
data class CreatedPasskey(
  val passkey: Passkey,
  val credentialId: String,
  val clientDataJson: String,
  val attestationObject: String,
  val authenticatorData: String,
  /** SPKI of the public key (`getPublicKey()`). */
  val publicKey: String,
)

data class AssertPasskeyRequest(val origin: String, val challenge: String)

/** A signed assertion, base64url; `signature` is DER, as WebAuthn wants it. */
data class PasskeyAssertion(
  val credentialId: String,
  val clientDataJson: String,
  val authenticatorData: String,
  val signature: String,
  val userHandle: String,
)

/**
 * Pass as a passkey provider. The Credential Manager service calls this; the byte-level logic is in
 * [WebAuthn], the same as the extension's. The caller has chosen the person's consent (the vault is
 * unlocked, the person answered the prompt): this does not check it.
 */
interface PasskeyAuthenticator {
  /** A new passkey for the site. Throws [PassVaultException] when the origin may not use the rpId. */
  fun create(request: CreatePasskeyRequest, nowMs: Long): CreatedPasskey

  /** Signs the site's challenge with [passkey]. Throws [PassVaultException] when the origin may not use its rpId. */
  fun assert(passkey: Passkey, request: AssertPasskeyRequest): PasskeyAssertion
}

/** The JCA implementation: P-256 keys from the platform, ECDSA with SHA-256 (DER). */
class PassPasskeyAuthenticator(private val random: SecureRandom = SecureRandom()) : PasskeyAuthenticator {

  override fun create(request: CreatePasskeyRequest, nowMs: Long): CreatedPasskey {
    checkRpId(request.rpId, request.origin)
    val pair = KeyPairGenerator.getInstance("EC").apply {
      initialize(ECGenParameterSpec("secp256r1"), random)
    }.generateKeyPair()
    val public = pair.public as ECPublicKey
    val credentialId = ByteArray(CREDENTIAL_ID_BYTES).also { random.nextBytes(it) }
    val cose = WebAuthn.coseEs256Key(
      WebAuthn.coordinate(public.w.affineX),
      WebAuthn.coordinate(public.w.affineY),
    )
    val authenticatorData = WebAuthn.creationAuthenticatorData(request.rpId, credentialId, cose)
    val passkey = Passkey(
      credentialId = Base64Url.encode(credentialId),
      rpId = request.rpId,
      rpName = request.rpName,
      userHandle = request.userId,
      userName = request.userName,
      userDisplayName = request.userDisplayName,
      privateKey = Base64Url.encode(pair.private.encoded),
      algorithm = WebAuthn.ES256,
      counter = 0,
      createdAt = Time.iso(nowMs),
    )
    return CreatedPasskey(
      passkey = passkey,
      credentialId = passkey.credentialId,
      clientDataJson = Base64Url.encode(WebAuthn.clientData("webauthn.create", request.challenge, request.origin)),
      attestationObject = Base64Url.encode(WebAuthn.attestationObject(authenticatorData)),
      authenticatorData = Base64Url.encode(authenticatorData),
      publicKey = Base64Url.encode(public.encoded),
    )
  }

  override fun assert(passkey: Passkey, request: AssertPasskeyRequest): PasskeyAssertion {
    checkRpId(passkey.rpId, request.origin)
    val key = KeyFactory.getInstance("EC").generatePrivate(
      PKCS8EncodedKeySpec(Base64Url.decode(passkey.privateKey)),
    )
    val clientData = WebAuthn.clientData("webauthn.get", request.challenge, request.origin)
    val authenticatorData = WebAuthn.assertionAuthenticatorData(passkey.rpId)
    // The signed data is authenticatorData || SHA-256(clientDataJSON), hashed once more by ECDSA-SHA256.
    val signature = Signature.getInstance("SHA256withECDSA").run {
      initSign(key, random)
      update(authenticatorData)
      update(WebAuthn.sha256(clientData))
      sign()
    }
    return PasskeyAssertion(
      credentialId = passkey.credentialId,
      clientDataJson = Base64Url.encode(clientData),
      authenticatorData = Base64Url.encode(authenticatorData),
      signature = Base64Url.encode(signature),
      userHandle = passkey.userHandle,
    )
  }

  private fun checkRpId(rpId: String, origin: String) {
    if (!WebAuthn.rpIdAllowed(rpId, origin)) {
      throw PassVaultException("This site may not use passkeys of this domain.")
    }
  }

  private companion object {
    const val CREDENTIAL_ID_BYTES = 16
  }
}
