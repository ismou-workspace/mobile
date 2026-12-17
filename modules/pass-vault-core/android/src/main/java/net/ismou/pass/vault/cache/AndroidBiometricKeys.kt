package net.ismou.pass.vault.cache

import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import java.security.KeyStore
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey

/**
 * The biometric unlock's key, in the Android Keystore: AES-256-GCM, never exportable, usable only
 * after a strong biometric check ([KeyProperties.AUTH_BIOMETRIC_STRONG], per use). A new fingerprint
 * or face enrolled on the phone invalidates it, so the vault key can't be opened by a stranger's finger.
 * Device credentials (PIN, pattern) don't release it: the master password is the fallback, in the app.
 */
object AndroidBiometricKeys : BiometricKeyStore {
  const val ALIAS = "net.ismou.pass.vault.biometric"
  private const val PROVIDER = "AndroidKeyStore"

  override fun key(): SecretKey? {
    val store = KeyStore.getInstance(PROVIDER).apply { load(null) }
    return store.getKey(ALIAS, null) as? SecretKey
  }

  override fun createKey(): SecretKey {
    val builder = KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
      .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
      .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
      .setKeySize(256)
      .setRandomizedEncryptionRequired(true)
      .setUserAuthenticationRequired(true)
      .setInvalidatedByBiometricEnrollment(true)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      // Every use is authenticated: no window of time in which the key stays open.
      builder.setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG)
    } else {
      // Before Android 11, a negative duration means the same: authentication on every use.
      builder.setUserAuthenticationValidityDurationSeconds(-1)
    }
    val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, PROVIDER)
    generator.init(builder.build())
    return generator.generateKey()
  }

  override fun deleteKey() {
    KeyStore.getInstance(PROVIDER).apply { load(null) }.deleteEntry(ALIAS)
  }
}
