package net.ismou.pass.vault.cache

import net.ismou.pass.vault.crypto.VaultKey
import java.io.File
import java.io.IOException
import javax.crypto.Cipher
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * The key a biometric unlock seals the vault key with: created new on enrolment, deleted on disable.
 * On the device it is an AES-256-GCM key of the Android Keystore that needs a strong biometric check
 * for every use ([AndroidBiometricKeys]); the JVM tests hold one in memory.
 */
interface BiometricKeyStore {
  /** The current key, or `null` when there is none (or the device no longer has it). */
  fun key(): SecretKey?

  /** A new key, replacing any old one. */
  fun createKey(): SecretKey

  /** Deletes the key. */
  fun deleteKey()
}

/**
 * The vault key, sealed for biometric unlock. The master password is never kept: the vault key is
 * wrapped with a Keystore key that only a biometric check releases, and on disk there is only the IV
 * and the ciphertext (`iv + ciphertext`, in [FILE]).
 *
 * The cipher is the one the biometric prompt authenticates (a `CryptoObject`): the caller asks for it
 * ([enrollCipher] to seal, [unlockCipher] to open), shows the prompt with it, then passes the cipher
 * the prompt returns to [seal] or [open]. Nothing here shows a prompt.
 *
 * The master password is asked again every [TTL_MS]: [passwordUsed] dates each unlock with it (or with the
 * recovery key). Past that, or with a clock set before the date, [unlockCipher] gives nothing and the sealed
 * key stays until the password was typed.
 *
 * A key the device has invalidated (a new fingerprint enrolled) throws
 * `KeyPermanentlyInvalidatedException` from [unlockCipher]: the caller calls [disable] and asks for
 * the master password.
 */
class BiometricUnlock(
  private val directory: File,
  private val keys: BiometricKeyStore,
  private val clock: () -> Long = System::currentTimeMillis,
) {
  /** Whether a sealed vault key is kept on this device. */
  val isEnabled: Boolean get() = file().exists()

  /** Records that the master password, or the recovery key, opened the vault now. */
  @Synchronized
  fun passwordUsed() {
    directory.mkdirs()
    File(directory, DATE_FILE).writeText(clock().toString())
  }

  /** Whether the master password has to be typed before the sealed key may be used. */
  @Synchronized
  fun isPasswordDue(): Boolean {
    val date = File(directory, DATE_FILE)
    val used = (if (date.exists()) date.readText().toLongOrNull() else null) ?: return true
    val since = clock() - used
    return since < 0 || since >= TTL_MS
  }

  /**
   * A cipher to seal the vault key with, on a new key. Any earlier sealed key is forgotten first: a
   * person who cancels the prompt is left with biometric unlock off, not with a key nobody can use.
   */
  @Synchronized
  fun enrollCipher(): Cipher {
    disable()
    val key = keys.createKey()
    return Cipher.getInstance(TRANSFORMATION).apply { init(Cipher.ENCRYPT_MODE, key) }
  }

  /** Seals [key] with the [cipher] of [enrollCipher], once the prompt has authenticated it. The result is kept on disk. */
  @Synchronized
  fun seal(cipher: Cipher, key: VaultKey) {
    val raw = key.copyBytes()
    try {
      val sealed = cipher.doFinal(raw)
      writeAtomically(cipher.iv + sealed)
    } finally {
      raw.fill(0)
    }
  }

  /**
   * A cipher to open the sealed vault key with, or `null` when none is kept, the password is due
   * ([isPasswordDue]), or its key is gone (then biometric unlock is disabled here).
   */
  @Synchronized
  fun unlockCipher(): Cipher? {
    val stored = read() ?: return null
    if (isPasswordDue()) return null
    val key = keys.key() ?: run {
      disable()
      return null
    }
    return Cipher.getInstance(TRANSFORMATION).apply {
      init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(TAG_BITS, stored.copyOfRange(0, IV_BYTES)))
    }
  }

  /** The vault key, opened with the [cipher] of [unlockCipher] once the prompt has authenticated it. */
  @Synchronized
  fun open(cipher: Cipher): VaultKey {
    val stored = read() ?: throw IllegalStateException("No vault key is kept for biometric unlock.")
    val raw = cipher.doFinal(stored.copyOfRange(IV_BYTES, stored.size))
    try {
      return VaultKey(raw)
    } finally {
      raw.fill(0)
    }
  }

  /** Turns biometric unlock off here: the sealed key and its Keystore key are deleted. */
  @Synchronized
  fun disable() {
    file().delete()
    keys.deleteKey()
  }

  private fun read(): ByteArray? {
    val file = file()
    if (!file.exists()) return null
    val stored = file.readBytes()
    if (stored.size <= IV_BYTES) {
      // Damaged: it can't be opened, so it is forgotten.
      disable()
      return null
    }
    return stored
  }

  private fun writeAtomically(bytes: ByteArray) {
    directory.mkdirs()
    val target = file()
    val temporary = File(directory, "${target.name}.tmp")
    temporary.writeBytes(bytes)
    if (target.exists()) target.delete()
    if (!temporary.renameTo(target)) {
      temporary.delete()
      throw IOException("The biometric unlock could not be saved.")
    }
  }

  private fun file(): File = File(directory, FILE)

  companion object {
    const val FILE = "vault-key-biometric.bin"
    const val DATE_FILE = "vault-password-used"
    const val TTL_MS = 14L * 24 * 60 * 60 * 1000
    const val TRANSFORMATION = "AES/GCM/NoPadding"
    const val IV_BYTES = 12
    const val TAG_BITS = 128
  }
}
