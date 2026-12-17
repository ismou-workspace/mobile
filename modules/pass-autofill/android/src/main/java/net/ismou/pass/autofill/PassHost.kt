package net.ismou.pass.autofill

import android.content.Context
import net.ismou.pass.vault.api.HttpUrlConnectionTransport
import net.ismou.pass.vault.api.PassApi
import net.ismou.pass.vault.cache.AndroidBiometricKeys
import net.ismou.pass.vault.cache.BiometricUnlock
import net.ismou.pass.vault.cache.EncryptedCache
import net.ismou.pass.vault.session.PassVault
import net.ismou.pass.vault.session.VaultState
import java.io.File

/**
 * The Pass session of the device's Ismou account: the bearer for the Pass API. The host app wires
 * it to the account (the Ismou app's session); this module does not sign anyone in.
 */
interface PassSessionProvider {
  /** The current bearer. With [renew], the session is renewed first (the last one was refused). */
  fun bearer(renew: Boolean): String
}

/**
 * The vault of this process, shared by the services and the Pass app's screens: one unlock, one
 * key in memory. The host installs it once; the services then use it and do nothing else with it.
 *
 * The vault key is never kept unlocked on the device: a person unlocks with the master password or,
 * when they turned it on, with a biometric check ([BiometricUnlock], sealed on this device).
 */
object PassHost {
  private class Installed(val vault: PassVault, val cache: EncryptedCache, val biometric: BiometricUnlock)

  @Volatile
  private var installed: Installed? = null

  /** Whether the host has installed the vault (the account is set up on this device). */
  val isInstalled: Boolean get() = installed != null

  /**
   * Installs the vault: [baseUrl] is the Pass API (`https://`), [session] its bearer. The encrypted
   * cache and the biometric unlock live in the app's private files. Installing again replaces the vault.
   */
  @Synchronized
  fun install(context: Context, baseUrl: String, session: PassSessionProvider) {
    val api = PassApi(HttpUrlConnectionTransport(baseUrl), session::bearer)
    val directory = File(context.applicationContext.filesDir, "pass")
    val cache = EncryptedCache(directory)
    val biometric = BiometricUnlock(directory, AndroidBiometricKeys)
    installed = Installed(PassVault(api, cache = cache), cache, biometric)
  }

  /** Forgets the installed vault: its key is wiped, its cached records and its biometric unlock are deleted. A no-op when none is installed. */
  @Synchronized
  fun uninstall() {
    installed?.let {
      it.vault.lock()
      it.cache.clear()
      it.biometric.disable()
    }
    installed = null
  }

  /** The process's vault. Throws when the host has not installed one. */
  fun vault(): PassVault = (installed ?: throw IllegalStateException("Ismou Pass is not installed here.")).vault

  /** The encrypted cache of the vault's records. */
  fun cache(): EncryptedCache = (installed ?: throw IllegalStateException("Ismou Pass is not installed here.")).cache

  /** The biometric unlock of the vault: the vault key sealed on this device, if the person turned it on. */
  fun biometric(): BiometricUnlock = (installed ?: throw IllegalStateException("Ismou Pass is not installed here.")).biometric

  /** Whether the vault is unlocked now. Nothing is unlocked here on the person's behalf: a locked vault is opened by the unlock screen. */
  fun isUnlocked(): Boolean = vault().state is VaultState.Unlocked
}
