package net.ismou.pass.vault.crypto

import net.ismou.pass.vault.DecryptionException
import org.bouncycastle.crypto.digests.SHA256Digest
import org.bouncycastle.crypto.generators.HKDFBytesGenerator
import org.bouncycastle.crypto.params.HKDFParameters
import java.security.GeneralSecurityException
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

/** HKDF-SHA-256 with an empty salt, as Pass derives every key (`expandKey`/`expandBytes` on the web). */
object Hkdf {
  const val OUTPUT_BYTES = 32

  fun expand(material: ByteArray, purpose: String): ByteArray {
    val generator = HKDFBytesGenerator(SHA256Digest())
    generator.init(HKDFParameters(material, null, purpose.toByteArray(Charsets.UTF_8)))
    val out = ByteArray(OUTPUT_BYTES)
    generator.generateBytes(out, 0, OUTPUT_BYTES)
    return out
  }
}

/**
 * The vault key: 256 bits, in memory only while the vault is unlocked. Never printed, never
 * written to disk in the clear: biometric unlock keeps it sealed with a Keystore key (see `BiometricUnlock`).
 */
class VaultKey(material: ByteArray) {
  private val material: ByteArray

  init {
    require(material.size == Hkdf.OUTPUT_BYTES) { "A vault key is 32 bytes." }
    this.material = material.copyOf()
  }

  /** A copy of the raw key: the caller wipes it when done. */
  fun copyBytes(): ByteArray = material.copyOf()

  /** Overwrites the key in memory (locking). The key object is no longer usable afterwards. */
  fun wipe() = material.fill(0)

  override fun toString(): String = "VaultKey(redacted)"
}

/** Random bytes from the platform's SecureRandom. */
internal object Random {
  private val source = SecureRandom()

  fun bytes(count: Int): ByteArray = ByteArray(count).also { source.nextBytes(it) }
}

/** Associated data: what each blob is bound to, so none can be swapped for another (as the web's `AAD`). */
object Aad {
  fun item(itemId: String) = "pass:item:$itemId"
  fun vault(vaultId: String) = "pass:vault:$vaultId"
  const val SETTINGS = "pass:settings"
  const val VAULT_KEY_PASSWORD = "pass:vault-key:password"
  const val VAULT_KEY_RECOVERY = "pass:vault-key:recovery"
  const val VAULT_KEY_PIN = "pass:vault-key:pin"
}

/**
 * The `v1.<iv>.<ciphertext>` blob: AES-256-GCM with a 12-byte IV and a 16-byte tag appended to the
 * ciphertext, the IV and the ciphertext in base64url without padding.
 */
object Blob {
  const val VERSION = "v1"
  const val MAX_LENGTH = 200_000
  private const val IV_BYTES = 12
  private const val TAG_BITS = 128
  private val SHAPE = Regex("^v1\\.[A-Za-z0-9_-]{16}\\.[A-Za-z0-9_-]{22,}$")

  /** Encrypts [plaintext] under [key], bound to [aad]. The IV is random unless one is given (tests). */
  fun seal(key: ByteArray, plaintext: ByteArray, aad: String, iv: ByteArray = Random.bytes(IV_BYTES)): String {
    require(iv.size == IV_BYTES)
    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(Cipher.ENCRYPT_MODE, SecretKeySpec(key, "AES"), GCMParameterSpec(TAG_BITS, iv))
    cipher.updateAAD(aad.toByteArray(Charsets.UTF_8))
    val ciphertext = cipher.doFinal(plaintext)
    return "$VERSION.${Base64Url.encode(iv)}.${Base64Url.encode(ciphertext)}"
  }

  /** Whether a string has the blob's shape and size (the server's own check, `EncryptedSchema`). */
  fun isShape(blob: String): Boolean = blob.length <= MAX_LENGTH && SHAPE.matches(blob)

  /** Opens a blob under [key] with its [aad]; any failure (shape, key, tag, AAD) is a [DecryptionException]. */
  fun open(key: ByteArray, blob: String, aad: String): ByteArray {
    if (!isShape(blob)) throw DecryptionException()
    val parts = blob.split('.')
    return try {
      val cipher = Cipher.getInstance("AES/GCM/NoPadding")
      cipher.init(
        Cipher.DECRYPT_MODE,
        SecretKeySpec(key, "AES"),
        GCMParameterSpec(TAG_BITS, Base64Url.decode(parts[1])),
      )
      cipher.updateAAD(aad.toByteArray(Charsets.UTF_8))
      cipher.doFinal(Base64Url.decode(parts[2]))
    } catch (error: GeneralSecurityException) {
      throw DecryptionException()
    } catch (error: IllegalArgumentException) {
      throw DecryptionException()
    }
  }
}
