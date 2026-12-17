package net.ismou.pass.vault.cache

import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import java.security.KeyStore
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey

/**
 * The suggestion index's key, in the Android Keystore: AES-256-GCM, never exportable, and usable without any
 * user authentication (unlike [AndroidBiometricKeys]): the index must open while the vault is locked. It is
 * useless off this device, and the index it seals holds titles, usernames and addresses, never a secret.
 */
object AndroidIndexKey : IndexKeyStore {
  const val ALIAS = "net.ismou.pass.vault.index"
  private const val PROVIDER = "AndroidKeyStore"

  override fun key(): SecretKey? {
    val store = KeyStore.getInstance(PROVIDER).apply { load(null) }
    return store.getKey(ALIAS, null) as? SecretKey
  }

  override fun createKey(): SecretKey {
    val spec = KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
      .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
      .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
      .setKeySize(256)
      .setRandomizedEncryptionRequired(true)
      .build()
    val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, PROVIDER)
    generator.init(spec)
    return generator.generateKey()
  }

  override fun deleteKey() {
    KeyStore.getInstance(PROVIDER).apply { load(null) }.deleteEntry(ALIAS)
  }
}
