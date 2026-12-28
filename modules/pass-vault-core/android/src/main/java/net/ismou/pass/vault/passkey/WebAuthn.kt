package net.ismou.pass.vault.passkey

import net.ismou.pass.vault.crypto.Base64Url
import net.ismou.pass.vault.match.RegistrableDomain
import java.math.BigInteger
import java.net.URI
import java.net.URISyntaxException
import java.security.MessageDigest
import java.util.Locale

/**
 * The byte-level parts of Pass as a WebAuthn authenticator (`pass/extension/src/background/authenticator.ts`):
 * ES256 keys, "none" attestation, user presence and verification, backup eligible and backed up.
 */
object WebAuthn {
  /** Pass' authenticator model (AAGUID), the same for every passkey it makes (base64url). */
  const val AAGUID_BASE64URL = "H2ttPD4qS36cXSqOTxt8kA"

  const val ES256 = -7

  private const val FLAG_USER_PRESENT = 0x01
  private const val FLAG_USER_VERIFIED = 0x04
  private const val FLAG_BACKUP_ELIGIBLE = 0x08
  private const val FLAG_BACKED_UP = 0x10
  private const val FLAG_ATTESTED_DATA = 0x40

  /** The flags of a passkey made: attested data included. */
  const val CREATE_FLAGS = FLAG_USER_PRESENT or FLAG_USER_VERIFIED or FLAG_BACKUP_ELIGIBLE or FLAG_BACKED_UP or FLAG_ATTESTED_DATA

  /** The flags of an assertion: no attested data. */
  const val ASSERT_FLAGS = FLAG_USER_PRESENT or FLAG_USER_VERIFIED or FLAG_BACKUP_ELIGIBLE or FLAG_BACKED_UP

  /**
   * Whether a page of [origin] may use passkeys of [rpId]: its own host, or a registrable domain above
   * it (never a public suffix), over HTTPS (localhost aside, for developers).
   */
  fun rpIdAllowed(rpId: String, origin: String): Boolean {
    val url = try {
      URI(origin)
    } catch (error: URISyntaxException) {
      return false
    }
    val scheme = url.scheme?.lowercase(Locale.ROOT) ?: return false
    val host = url.host?.lowercase(Locale.ROOT) ?: return false
    val local = host == "localhost"
    if (scheme != "https" && !(local && scheme == "http")) return false
    val id = rpId.lowercase(Locale.ROOT)
    if (local) return id == "localhost"
    if (RegistrableDomain.of(id) == null) return false
    return host == id || host.endsWith(".$id")
  }

  /** `clientDataJSON` as the browser writes it for the page (`JSON.stringify` of these four keys). */
  fun clientData(type: String, challenge: String, origin: String): ByteArray =
    ("{\"type\":${jsonString(type)},\"challenge\":${jsonString(challenge)},\"origin\":${jsonString(origin)},\"crossOrigin\":false}")
      .toByteArray(Charsets.UTF_8)

  /** The authenticator data of a creation: the RP id hash, the flags, a zero counter, and the attested credential. */
  fun creationAuthenticatorData(rpId: String, credentialId: ByteArray, cosePublicKey: ByteArray): ByteArray =
    sha256(rpId.toByteArray(Charsets.UTF_8)) +
      byteArrayOf(CREATE_FLAGS.toByte()) +
      counter(0) +
      AAGUID +
      byteArrayOf((credentialId.size shr 8).toByte(), credentialId.size.toByte()) +
      credentialId +
      cosePublicKey

  /** The authenticator data of an assertion: the RP id hash, the flags, a zero counter (synced passkeys count nothing). */
  fun assertionAuthenticatorData(rpId: String): ByteArray =
    sha256(rpId.toByteArray(Charsets.UTF_8)) + byteArrayOf(ASSERT_FLAGS.toByte()) + counter(0)

  /** The COSE key of an ES256 public key: `{1: 2 (EC2), 3: -7 (ES256), -1: 1 (P-256), -2: x, -3: y}`. */
  fun coseEs256Key(x: ByteArray, y: ByteArray): ByteArray = Cbor.encode(
    linkedMapOf<Any, Any>(1 to 2, 3 to ES256, -1 to 1, -2 to x, -3 to y),
  )

  /** The attestation object of "none": `{fmt: "none", attStmt: {}, authData}`. */
  fun attestationObject(authenticatorData: ByteArray): ByteArray = Cbor.encode(
    linkedMapOf<Any, Any>("fmt" to "none", "attStmt" to emptyMap<String, Any>(), "authData" to authenticatorData),
  )

  /** SHA-256 of [bytes]. */
  fun sha256(bytes: ByteArray): ByteArray = MessageDigest.getInstance("SHA-256").digest(bytes)

  /** A P-256 coordinate, as 32 big-endian bytes (no sign byte, no short form). */
  fun coordinate(value: BigInteger): ByteArray {
    val raw = value.toByteArray()
    val trimmed = if (raw.size > 32) raw.copyOfRange(raw.size - 32, raw.size) else raw
    val out = ByteArray(32)
    trimmed.copyInto(out, 32 - trimmed.size)
    return out
  }

  private val AAGUID: ByteArray = Base64Url.decode(AAGUID_BASE64URL)

  private fun counter(value: Int): ByteArray = byteArrayOf(
    (value shr 24).toByte(),
    (value shr 16).toByte(),
    (value shr 8).toByte(),
    value.toByte(),
  )

  private fun jsonString(text: String): String {
    val out = StringBuilder("\"")
    for (c in text) {
      when {
        c == '"' -> out.append("\\\"")
        c == '\\' -> out.append("\\\\")
        c < ' ' -> out.append(String.format(Locale.ROOT, "\\u%04x", c.code))
        else -> out.append(c)
      }
    }
    return out.append('"').toString()
  }
}
