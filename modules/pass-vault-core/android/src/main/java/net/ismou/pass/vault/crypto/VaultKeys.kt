package net.ismou.pass.vault.crypto

import net.ismou.pass.vault.DecryptionException
import net.ismou.pass.vault.WrongPasswordException
import net.ismou.pass.vault.WrongRecoveryKeyException
import net.ismou.pass.vault.api.VaultKeyInput
import net.ismou.pass.vault.api.VaultKeyRecord
import net.ismou.pass.vault.api.VaultKeyUpdate

/** What setting a vault up makes: what the server keeps, the recovery key to show the person, the key. */
data class VaultSetup(val input: VaultKeyInput, val recoveryKey: String, val vaultKey: VaultKey)

/** A new recovery key wrapped around the same vault key; the old recovery key stops working. */
data class RecoveryRewrap(val update: VaultKeyUpdate, val recoveryKey: String)

/**
 * The vault key, wrapped twice on the server: by the master password (Argon2id, then HKDF) and by the
 * recovery key (HKDF). Key derivations are the web's, byte for byte (`crypto.ts`).
 */
object VaultKeys {
  private const val MASTER_PURPOSE = "ismou-pass/master-key"
  private const val RECOVERY_PURPOSE = "ismou-pass/recovery-key"
  private const val KEY_BYTES = 32
  private const val SALT_BYTES = 16

  /** Makes a vault key, wrapped with [password] and with a new recovery key. */
  fun setUp(password: String, kdf: Kdf = Kdf.DEFAULT): VaultSetup {
    val vaultKey = Random.bytes(KEY_BYTES)
    val salt = Random.bytes(SALT_BYTES)
    val recovery = Random.bytes(KEY_BYTES)
    val input = VaultKeyInput(
      kdf = kdf,
      salt = Base64Url.encode(salt),
      byPassword = Blob.seal(passwordKey(password, salt, kdf), vaultKey, Aad.VAULT_KEY_PASSWORD),
      byRecovery = Blob.seal(recoveryWrapKey(recovery), vaultKey, Aad.VAULT_KEY_RECOVERY),
    )
    return VaultSetup(input, RecoveryKey.format(recovery), VaultKey(vaultKey))
  }

  /** The vault key, unwrapped with the master password. A wrong password is [WrongPasswordException]. */
  fun unlockWithPassword(record: VaultKeyRecord, password: String): VaultKey {
    val key = passwordKey(password, Base64Url.decode(record.salt), record.kdf)
    return try {
      VaultKey(Blob.open(key, record.byPassword, Aad.VAULT_KEY_PASSWORD))
    } catch (error: DecryptionException) {
      throw WrongPasswordException()
    }
  }

  /** The vault key, unwrapped with the recovery key. A wrong or malformed key is [WrongRecoveryKeyException]. */
  fun unlockWithRecoveryKey(record: VaultKeyRecord, recoveryKey: String): VaultKey {
    val bytes = RecoveryKey.parse(recoveryKey) ?: throw WrongRecoveryKeyException()
    return try {
      VaultKey(Blob.open(recoveryWrapKey(bytes), record.byRecovery, Aad.VAULT_KEY_RECOVERY))
    } catch (error: DecryptionException) {
      throw WrongRecoveryKeyException()
    }
  }

  /** The vault key wrapped by a new master password (and a new salt); the recovery key stays. */
  fun rewrapWithPassword(
    record: VaultKeyRecord,
    vaultKey: VaultKey,
    password: String,
    kdf: Kdf = Kdf.DEFAULT,
  ): VaultKeyUpdate {
    val salt = Random.bytes(SALT_BYTES)
    val raw = vaultKey.copyBytes()
    try {
      return VaultKeyUpdate(
        revision = record.revision,
        kdf = kdf,
        salt = Base64Url.encode(salt),
        byPassword = Blob.seal(passwordKey(password, salt, kdf), raw, Aad.VAULT_KEY_PASSWORD),
        byRecovery = record.byRecovery,
      )
    } finally {
      raw.fill(0)
    }
  }

  /** The vault key wrapped by a new recovery key: the old one stops working. */
  fun rewrapWithNewRecoveryKey(record: VaultKeyRecord, vaultKey: VaultKey): RecoveryRewrap {
    val recovery = Random.bytes(KEY_BYTES)
    val raw = vaultKey.copyBytes()
    try {
      return RecoveryRewrap(
        update = VaultKeyUpdate(
          revision = record.revision,
          kdf = record.kdf,
          salt = record.salt,
          byPassword = record.byPassword,
          byRecovery = Blob.seal(recoveryWrapKey(recovery), raw, Aad.VAULT_KEY_RECOVERY),
        ),
        recoveryKey = RecoveryKey.format(recovery),
      )
    } finally {
      raw.fill(0)
    }
  }

  private fun passwordKey(password: String, salt: ByteArray, kdf: Kdf): ByteArray =
    Hkdf.expand(Argon2id.derive(password, salt, kdf), MASTER_PURPOSE)

  private fun recoveryWrapKey(recovery: ByteArray): ByteArray = Hkdf.expand(recovery, RECOVERY_PURPOSE)
}
