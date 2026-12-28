package net.ismou.pass.vault.crypto

import net.ismou.pass.vault.MalformedException
import net.ismou.pass.vault.api.PinUnlock

/** The server's side of a PIN: registering its verifier, and trading a right verifier for the secret. */
interface PinServer {
  /** Registers the verifier of a new PIN; the server answers the device's unlock key id and its secret (base64url). */
  fun register(verifier: String): PinRegistration

  /**
   * The secret, for a right verifier. Throws [net.ismou.pass.vault.WrongPinException] when the verifier
   * is wrong, or when the PIN was forgotten.
   */
  fun secret(unlockKeyId: String, verifier: String): String
}

data class PinRegistration(val unlockKeyId: String, val secret: String)

/**
 * Unlocking with a six-digit PIN on one device. The PIN alone is too short to protect anything offline,
 * so the vault key kept on the device is wrapped with a key made of the PIN *and* the server's secret.
 * The server gives the secret only to whoever proves the PIN, and forgets it after a few wrong tries.
 */
object Pin {
  const val LENGTH = 6
  private const val SALT_BYTES = 16
  private const val SECRET_BYTES = 32
  private const val VERIFIER_PURPOSE = "ismou-pass/pin-verifier"
  private const val WRAP_PURPOSE = "ismou-pass/pin-key"

  /** Digits only, exactly [LENGTH] of them (ASCII, as on a phone). */
  fun isValid(pin: String): Boolean = pin.length == LENGTH && pin.all { it in '0'..'9' }

  /** Sets a PIN up on this device: registers its verifier, and wraps the vault key with the PIN and the secret. */
  fun setUp(pin: String, vaultKey: VaultKey, server: PinServer): PinUnlock {
    require(isValid(pin)) { "A PIN is $LENGTH digits." }
    val salt = Random.bytes(SALT_BYTES)
    val kdf = Kdf.DEFAULT
    val material = Argon2id.derive(pin, salt, kdf)
    val registration = server.register(verifierOf(material))
    val secret = Base64Url.decode(registration.secret)
    if (secret.size != SECRET_BYTES) throw MalformedException("pin secret")
    val raw = vaultKey.copyBytes()
    try {
      return PinUnlock(
        unlockKeyId = registration.unlockKeyId,
        salt = Base64Url.encode(salt),
        kdf = kdf,
        wrapped = Blob.seal(wrapKey(material, secret), raw, Aad.VAULT_KEY_PIN),
      )
    } finally {
      raw.fill(0)
    }
  }

  /** The vault key, unwrapped with the PIN. */
  fun unlock(stored: PinUnlock, pin: String, server: PinServer): VaultKey {
    require(isValid(pin)) { "A PIN is $LENGTH digits." }
    val material = Argon2id.derive(pin, Base64Url.decode(stored.salt), stored.kdf)
    val secret = Base64Url.decode(server.secret(stored.unlockKeyId, verifierOf(material)))
    if (secret.size != SECRET_BYTES) throw MalformedException("pin secret")
    return VaultKey(Blob.open(wrapKey(material, secret), stored.wrapped, Aad.VAULT_KEY_PIN))
  }

  private fun verifierOf(material: ByteArray): String =
    Base64Url.encode(Hkdf.expand(material, VERIFIER_PURPOSE))

  private fun wrapKey(material: ByteArray, secret: ByteArray): ByteArray =
    Hkdf.expand(material + secret, WRAP_PURPOSE)
}
