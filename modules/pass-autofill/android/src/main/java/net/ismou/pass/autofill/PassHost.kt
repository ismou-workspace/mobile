package net.ismou.pass.autofill

import android.content.Context
import net.ismou.pass.vault.api.HttpUrlConnectionTransport
import net.ismou.pass.vault.api.PassApi
import net.ismou.pass.vault.cache.AndroidBiometricKeys
import net.ismou.pass.vault.cache.AndroidIndexKey
import net.ismou.pass.vault.cache.BiometricUnlock
import net.ismou.pass.vault.cache.EncryptedCache
import net.ismou.pass.vault.cache.IndexedItem
import net.ismou.pass.vault.cache.SuggestionIndex
import net.ismou.pass.vault.icons.SiteIconStore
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
 * when they turned it on, with a biometric check ([BiometricUnlock], sealed on this device). The
 * suggestion index (titles, usernames and addresses, sealed without authentication) lives only while
 * biometric unlock is on; the sites' icons are cached in the app's files.
 */
object PassHost {
  private const val LOCK_PREFERENCES = "pass-lock"
  private const val LOCK_MINUTES = "minutes"
  private const val DEFAULT_LOCK_MINUTES = 15

  private class Installed(
    val vault: PassVault,
    val cache: EncryptedCache,
    val biometric: BiometricUnlock,
    val suggestions: SuggestionIndex,
    val icons: SiteIconStore,
  )

  @Volatile
  private var installed: Installed? = null

  /** Whether the host has installed the vault (the account is set up on this device). */
  val isInstalled: Boolean get() = installed != null

  /**
   * Installs the vault: [baseUrl] is the Pass API (`https://`), [session] its bearer. The encrypted
   * cache, the biometric unlock, the suggestion index and the icons live in the app's private files.
   * Installing again replaces the vault.
   */
  @Synchronized
  fun install(context: Context, baseUrl: String, session: PassSessionProvider) {
    val api = PassApi(HttpUrlConnectionTransport(baseUrl), session::bearer)
    val directory = File(context.applicationContext.filesDir, "pass")
    val cache = EncryptedCache(directory)
    val biometric = BiometricUnlock(directory, AndroidBiometricKeys)
    val suggestions = SuggestionIndex(directory, AndroidIndexKey)
    val icons = SiteIconStore(File(directory, "icons"), api)
    val vault = PassVault(api, cache = cache, suggestions = suggestions)
    vault.lockAfterMillis = millis(lockAfterMinutes(context))
    installed = Installed(vault, cache, biometric, suggestions, icons)
  }

  /** How long without activity the vault stays open, on this device. */
  fun lockAfterMinutes(context: Context): Int =
    lockPreferences(context).getInt(LOCK_MINUTES, DEFAULT_LOCK_MINUTES)

  fun setLockAfterMinutes(context: Context, minutes: Int) {
    require(minutes > 0) { "The vault locks after some time." }
    lockPreferences(context).edit().putInt(LOCK_MINUTES, minutes).apply()
    installed?.vault?.lockAfterMillis = millis(minutes)
  }

  private fun lockPreferences(context: Context) =
    context.applicationContext.getSharedPreferences(LOCK_PREFERENCES, Context.MODE_PRIVATE)

  private fun millis(minutes: Int): Long = minutes * 60_000L

  /**
   * Forgets the installed vault: its key is wiped, its cached records, its biometric unlock, its suggestion
   * index and its icons are deleted. A no-op when none is installed.
   */
  @Synchronized
  fun uninstall() {
    installed?.let {
      it.vault.lock()
      it.cache.clear()
      it.biometric.disable()
      it.suggestions.delete()
      it.icons.clear()
    }
    installed = null
  }

  /** The process's vault. Throws when the host has not installed one. */
  fun vault(): PassVault = (installed ?: throw IllegalStateException("Ismou Pass is not installed here.")).vault

  /** The encrypted cache of the vault's records. */
  fun cache(): EncryptedCache = (installed ?: throw IllegalStateException("Ismou Pass is not installed here.")).cache

  /** The biometric unlock of the vault: the vault key sealed on this device, if the person turned it on. */
  fun biometric(): BiometricUnlock = (installed ?: throw IllegalStateException("Ismou Pass is not installed here.")).biometric

  /** The suggestion index: on while biometric unlock is on, written by the unlocked vault only. */
  fun suggestions(): SuggestionIndex = (installed ?: throw IllegalStateException("Ismou Pass is not installed here.")).suggestions

  /** The sites' icons cached on this device. */
  fun icons(): SiteIconStore = (installed ?: throw IllegalStateException("Ismou Pass is not installed here.")).icons

  /**
   * Turns biometric unlock off here, and the suggestion index with it (it is tied to the biometric unlock).
   * Used when the biometric key is gone: a new fingerprint or face, or a key the device no longer has.
   */
  @Synchronized
  fun forgetBiometricUnlock() {
    val held = installed ?: return
    held.biometric.disable()
    held.suggestions.delete()
  }

  /**
   * The suggestion index, read while the vault is locked: the entries, or `null` when the index is off (or
   * biometric unlock is). An index that is on without biometric unlock is deleted here: it must not outlive it.
   */
  fun lockedSuggestions(): List<IndexedItem>? {
    val held = installed ?: return null
    if (!held.biometric.isEnabled) {
      held.suggestions.delete()
      return null
    }
    return held.suggestions.load()
  }

  /** Whether the vault is unlocked now. Nothing is unlocked here on the person's behalf: a locked vault is opened by the unlock screen. */
  fun isUnlocked(): Boolean = vault().state is VaultState.Unlocked
}
