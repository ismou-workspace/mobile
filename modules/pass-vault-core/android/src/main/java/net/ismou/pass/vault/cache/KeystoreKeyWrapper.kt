package net.ismou.pass.vault.cache

import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Wraps with an AES-256-GCM key held by the Android Keystore: the key never leaves the secure
 * hardware or the system's keystore. Unlock-free by default: the key needs no user authentication.
 *
 * Seam for later: [requireUserAuthentication] would bind the key to a biometric or the device
 * credential (`setUserAuthenticationRequired`, and a `BiometricPrompt` with a `CryptoObject` to
 * use it). It is refused for now rather than silently ignored.
 */
class KeystoreKeyWrapper(
  private val alias: String = DEFAULT_ALIAS,
  requireUserAuthentication: Boolean = false,
) : KeyWrapper {
  init {
    require(!requireUserAuthentication) { "Biometric-bound keys are not built yet." }
  }

  override fun wrap(plain: ByteArray): ByteArray {
    val cipher = Cipher.getInstance(TRANSFORMATION)
    cipher.init(Cipher.ENCRYPT_MODE, key())
    return cipher.iv + cipher.doFinal(plain)
  }

  override fun unwrap(wrapped: ByteArray): ByteArray {
    require(wrapped.size > IV_BYTES) { "Not a wrapped key." }
    val cipher = Cipher.getInstance(TRANSFORMATION)
    cipher.init(
      Cipher.DECRYPT_MODE,
      key(),
      GCMParameterSpec(TAG_BITS, wrapped.copyOfRange(0, IV_BYTES)),
    )
    return cipher.doFinal(wrapped.copyOfRange(IV_BYTES, wrapped.size))
  }

  private fun key(): SecretKey {
    val store = KeyStore.getInstance(PROVIDER).apply { load(null) }
    (store.getKey(alias, null) as? SecretKey)?.let { return it }
    val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, PROVIDER)
    generator.init(
      KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
        .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
        .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
        .setKeySize(256)
        .setRandomizedEncryptionRequired(true)
        .build(),
    )
    return generator.generateKey()
  }

  companion object {
    const val DEFAULT_ALIAS = "net.ismou.pass.vault.local"
    private const val PROVIDER = "AndroidKeyStore"
    private const val TRANSFORMATION = "AES/GCM/NoPadding"
    private const val IV_BYTES = 12
    private const val TAG_BITS = 128
  }
}
