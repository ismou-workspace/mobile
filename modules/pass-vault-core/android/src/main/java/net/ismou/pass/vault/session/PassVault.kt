package net.ismou.pass.vault.session

import net.ismou.pass.vault.DecryptionException
import net.ismou.pass.vault.LockedException
import net.ismou.pass.vault.MalformedException
import net.ismou.pass.vault.api.ItemInput
import net.ismou.pass.vault.api.ItemRecord
import net.ismou.pass.vault.api.ItemUpdate
import net.ismou.pass.vault.api.PassApi
import net.ismou.pass.vault.api.PinUnlock
import net.ismou.pass.vault.api.SettingsRecord
import net.ismou.pass.vault.api.VaultKeyRecord
import net.ismou.pass.vault.api.VaultRecord
import net.ismou.pass.vault.cache.CacheSnapshot
import net.ismou.pass.vault.cache.EncryptedCache
import net.ismou.pass.vault.cache.IndexedItem
import net.ismou.pass.vault.cache.SuggestionIndex
import net.ismou.pass.vault.crypto.Aad
import net.ismou.pass.vault.crypto.Blob
import net.ismou.pass.vault.crypto.Pin
import net.ismou.pass.vault.crypto.VaultKey
import net.ismou.pass.vault.crypto.VaultKeys
import net.ismou.pass.vault.crypto.VaultSetup
import net.ismou.pass.vault.model.DecryptedItem
import net.ismou.pass.vault.model.ItemCodec
import net.ismou.pass.vault.model.ItemContent
import net.ismou.pass.vault.model.LoginContent
import net.ismou.pass.vault.model.PasswordHistoryEntry
import net.ismou.pass.vault.model.RecordCodec
import net.ismou.pass.vault.model.SettingsContent
import net.ismou.pass.vault.model.Time
import net.ismou.pass.vault.model.VaultContent
import java.text.Collator
import java.util.Locale
import java.util.UUID

/** Whether the vault holds its key (unlocked, with the time of its last activity) or not. */
sealed class VaultState {
  object Locked : VaultState()
  class Unlocked(val lastActivityMs: Long) : VaultState()
}

/** A vault, decrypted, with what the server knows of it. */
data class DecryptedVault(val id: String, val revision: Int, val createdAt: String, val content: VaultContent)

/** The decrypted items, sorted, and how many stored items couldn't be read (tampered with, or a newer client's). */
data class ItemsSnapshot(val items: List<DecryptedItem>, val unreadable: Int)

/** The account's settings, decrypted: the defaults when none were saved or the saved ones can't be read. */
data class DecryptedSettings(val content: SettingsContent, val revision: Int)

/**
 * The vault of one Pass account on this device: the vault key in memory while unlocked, and every
 * read and write of the encrypted records. It holds no password, and no key outside [VaultKey].
 *
 * Auto-lock is the caller's decision: this class records the time of the last [touch] and answers
 * [idleMillis]; a timer, or the app going to the background, calls [lock]. Blocking calls: run them
 * off the main thread.
 *
 * With a [cache], every write keeps the cached records in step with the server: the revision it
 * answered, or the record gone. A cache that holds nothing yet is left alone: [syncCache] fills it.
 *
 * With a [suggestions] index, it is kept in step with the cache while it is on (see [setSuggestionsEnabled]).
 */
class PassVault(
  private val api: PassApi,
  private val clock: () -> Long = System::currentTimeMillis,
  private val cache: EncryptedCache? = null,
  private val suggestions: SuggestionIndex? = null,
) {
  private var key: VaultKey? = null
  private var lastActivityMs = 0L

  val state: VaultState
    @Synchronized get() = if (key != null) VaultState.Unlocked(lastActivityMs) else VaultState.Locked

  /** Milliseconds since the last activity, or `null` when locked. */
  @Synchronized
  fun idleMillis(): Long? = if (key != null) clock() - lastActivityMs else null

  /** Records activity: the caller calls it on each user action, so [idleMillis] counts from there. */
  @Synchronized
  fun touch() {
    if (key != null) lastActivityMs = clock()
  }

  /** Forgets the key (its memory is overwritten). Decrypted items the caller holds stay the caller's to drop. */
  @Synchronized
  fun lock() {
    key?.wipe()
    key = null
  }

  /** Unlocks with the master password. A wrong one is [net.ismou.pass.vault.WrongPasswordException]. */
  @Synchronized
  fun unlock(record: VaultKeyRecord, password: String) = install(VaultKeys.unlockWithPassword(record, password))

  @Synchronized
  fun unlockWithRecoveryKey(record: VaultKeyRecord, recoveryKey: String) =
    install(VaultKeys.unlockWithRecoveryKey(record, recoveryKey))

  /** Unlocks with the device's PIN (the server counts the wrong tries). */
  @Synchronized
  fun unlockWithPin(stored: PinUnlock, pin: String) = install(Pin.unlock(stored, pin, api.pinServer()))

  /** Unlocks with a key the caller restored (the local cache's, unwrapped by the Keystore). */
  @Synchronized
  fun unlockWith(vaultKey: VaultKey) = install(vaultKey)

  /** Runs [block] with a copy of the vault key's bytes, wiped after. Used to persist the key (wrapped). */
  @Synchronized
  fun <T> withKey(block: (VaultKey) -> T): T = block(current())

  /** Sets the vault up with [password]: the server keeps the wraps, the vault unlocks, the recovery key is returned to show once. */
  @Synchronized
  fun setUp(password: String): String {
    val setup: VaultSetup = VaultKeys.setUp(password)
    api.createVaultKey(setup.input)
    install(setup.vaultKey)
    return setup.recoveryKey
  }

  /** The vault key's wraps as the server keeps them, or `null` when the vault isn't set up. Online only. */
  fun vaultKeyRecord(): VaultKeyRecord? = api.getVaultKey()

  /** A new master password, wrapping the same vault key; [record] must be the one read last. */
  @Synchronized
  fun setPassword(record: VaultKeyRecord, newPassword: String): VaultKeyRecord {
    val update = VaultKeys.rewrapWithPassword(record, current(), newPassword)
    return api.updateVaultKey(update).also { saved -> updateCache { it.copy(vaultKey = saved) } }
  }

  /** A new recovery key, and the one the person must keep: the old one stops working. */
  @Synchronized
  fun resetRecoveryKey(record: VaultKeyRecord): String {
    val rewrap = VaultKeys.rewrapWithNewRecoveryKey(record, current())
    val saved = api.updateVaultKey(rewrap.update)
    updateCache { it.copy(vaultKey = saved) }
    return rewrap.recoveryKey
  }

  /**
   * Downloads the account's records into the cache (unlocked only): the key's wraps, the vaults,
   * every item (blobs as they are), the settings. Autofill and the next unlock read them from there.
   */
  @Synchronized
  fun syncCache() {
    val store = cache ?: return
    current()
    val snapshot = CacheSnapshot(
      vaultKey = api.getVaultKey(),
      vaults = api.listVaults(),
      items = api.listItems(),
      settings = api.getSettings(),
      savedAtMs = clock(),
    )
    store.save(snapshot)
    refreshIndex(snapshot)
  }

  /** Whether the suggestion index is on: the locked autofill and list read it, the vault keeps it up to date. */
  val suggestionsEnabled: Boolean get() = suggestions?.isEnabled == true

  /**
   * Turns the suggestion index on (written now from the cache, so the vault must be unlocked) or off (deleted).
   * Nothing here checks the biometric unlock: the caller does, the index is only for it.
   */
  @Synchronized
  fun setSuggestionsEnabled(enabled: Boolean) {
    val index = suggestions ?: return
    if (!enabled) {
      index.delete()
      return
    }
    current()
    index.save(IndexedItem.of(decryptItems(cache?.load()?.items.orEmpty()).items))
  }

  /** The vault a new item goes to: the first one, or a default vault made now when the account has none. */
  @Synchronized
  fun defaultVaultId(): String {
    api.listVaults().firstOrNull()?.let { return it.id }
    return createVault(VaultContent()).id
  }

  /** Creates a vault named by [content], under a new id: what the server kept, decrypted. */
  @Synchronized
  fun createVault(content: VaultContent): DecryptedVault {
    val id = UUID.randomUUID().toString()
    val json = RecordCodec.encodeVault(content).toByteArray(Charsets.UTF_8)
    val blob = withRaw { raw -> Blob.seal(raw, json, Aad.vault(id)) }
    val record = api.createVault(id, blob)
    updateCache { it.copy(vaults = it.vaults.filterNot { v -> v.id == record.id } + record) }
    return DecryptedVault(record.id, record.revision, record.createdAt, content)
  }

  /** The item with [id] as the server has it now, decrypted; `null` when there is none. */
  @Synchronized
  fun findItem(id: String): DecryptedItem? = items().items.firstOrNull { it.id == id }

  fun vaults(): List<DecryptedVault> {
    val records = api.listVaults()
    return withRaw { raw ->
      records
        .mapNotNull { decryptVault(raw, it) }
        .sortedWith(compareBy<DecryptedVault>({ it.createdAt }, { it.id }))
    }
  }

  /** Every item of the account, decrypted and sorted; the trash included (its items carry `trashedAt`). */
  fun items(): ItemsSnapshot = decryptItems(api.listItems())

  /** Decrypts the given records (from the API or the local cache); records that can't be read are counted, not fatal. */
  fun decryptItems(records: List<ItemRecord>): ItemsSnapshot = withRaw { raw ->
    val decrypted = ArrayList<DecryptedItem>()
    var unreadable = 0
    for (record in records) {
      val item = decryptItem(raw, record)
      if (item == null) unreadable++ else decrypted.add(item)
    }
    decrypted.sortWith(ITEM_ORDER)
    ItemsSnapshot(decrypted, unreadable)
  }

  /** Creates an item in [vaultId], under a new id, and returns what the server kept. */
  fun createItem(vaultId: String, content: ItemContent): ItemRecord {
    val id = UUID.randomUUID().toString()
    val blob = seal(id, content)
    return api.createItem(ItemInput(id, vaultId, blob)).also { record -> putCachedItem(record) }
  }

  /**
   * Saves an item's new content over the revision it was read at; 409 is [net.ismou.pass.vault.RevisionConflictException].
   * A login whose password changed keeps the one it had in its history: every writer goes through here.
   */
  fun updateItem(item: DecryptedItem, content: ItemContent): ItemRecord {
    val saved = if (content is LoginContent) withPasswordHistory(item.content, content, clock()) else content
    return api.updateItem(item.id, ItemUpdate(revision = item.revision, content = seal(item.id, saved)))
      .also { record -> putCachedItem(record) }
  }

  /** Moves an item to the trash, or back out of it. */
  fun setTrashed(item: DecryptedItem, trashed: Boolean): ItemRecord =
    api.updateItem(item.id, ItemUpdate(revision = item.revision, trashed = trashed))
      .also { record -> putCachedItem(record) }

  fun deleteItem(item: DecryptedItem) {
    api.deleteItem(item.id)
    updateCache { snapshot -> snapshot.copy(items = snapshot.items.filterNot { it.id == item.id }) }
  }

  fun settings(): DecryptedSettings {
    val record: SettingsRecord = api.getSettings()
    val defaults = DecryptedSettings(SettingsContent(), record.revision)
    val content = record.content ?: return defaults
    return withRaw { raw ->
      try {
        val json = String(Blob.open(raw, content, Aad.SETTINGS), Charsets.UTF_8)
        DecryptedSettings(RecordCodec.decodeSettings(json), record.revision)
      } catch (error: DecryptionException) {
        defaults
      } catch (error: MalformedException) {
        defaults
      }
    }
  }

  /** Saves the settings over the revision [current] was read at. */
  fun saveSettings(current: DecryptedSettings, content: SettingsContent): DecryptedSettings {
    val json = RecordCodec.encodeSettings(content)
    val blob = withRaw { raw -> Blob.seal(raw, json.toByteArray(Charsets.UTF_8), Aad.SETTINGS) }
    val saved = api.saveSettings(blob, current.revision)
    updateCache { it.copy(settings = saved) }
    return DecryptedSettings(content, saved.revision)
  }

  private fun install(vaultKey: VaultKey) {
    key?.wipe()
    key = vaultKey
    lastActivityMs = clock()
  }

  /** Writes [change] into the cached snapshot, when the cache holds one. A cache not filled yet stays as it is. */
  private fun updateCache(change: (CacheSnapshot) -> CacheSnapshot) {
    val store = cache ?: return
    val snapshot = store.load() ?: return
    val next = change(snapshot).copy(savedAtMs = clock())
    store.save(next)
    refreshIndex(next)
  }

  /**
   * Keeps the suggestion index in step with the cache it was written from, while it is on and the vault is
   * unlocked. A write that fails takes the index off rather than leave it stale: a deleted item must not be
   * suggested. Trashed items are left out by [IndexedItem.of].
   */
  private fun refreshIndex(snapshot: CacheSnapshot) {
    val index = suggestions ?: return
    if (!index.isEnabled || key == null) return
    try {
      index.save(IndexedItem.of(decryptItems(snapshot.items).items))
    } catch (error: Exception) {
      index.delete()
    }
  }

  private fun putCachedItem(record: ItemRecord) =
    updateCache { snapshot -> snapshot.copy(items = snapshot.items.filterNot { it.id == record.id } + record) }

  private fun current(): VaultKey {
    val held = key ?: throw LockedException()
    lastActivityMs = clock()
    return held
  }

  private inline fun <T> withRaw(block: (ByteArray) -> T): T {
    val raw = current().copyBytes()
    try {
      return block(raw)
    } finally {
      raw.fill(0)
    }
  }

  private fun seal(id: String, content: ItemContent): String {
    val json = ItemCodec.encode(content).toByteArray(Charsets.UTF_8)
    return withRaw { raw -> Blob.seal(raw, json, Aad.item(id)) }
  }

  private fun decryptItem(raw: ByteArray, record: ItemRecord): DecryptedItem? = try {
    val json = String(Blob.open(raw, record.content, Aad.item(record.id)), Charsets.UTF_8)
    DecryptedItem(
      id = record.id,
      vaultId = record.vaultId,
      revision = record.revision,
      trashedAt = record.trashedAt,
      createdAt = record.createdAt,
      updatedAt = record.updatedAt,
      content = ItemCodec.decode(json),
    )
  } catch (error: DecryptionException) {
    null
  } catch (error: MalformedException) {
    null
  }

  private fun decryptVault(raw: ByteArray, record: VaultRecord): DecryptedVault? = try {
    val json = String(Blob.open(raw, record.content, Aad.vault(record.id)), Charsets.UTF_8)
    DecryptedVault(record.id, record.revision, record.createdAt, RecordCodec.decodeVault(json))
  } catch (error: DecryptionException) {
    null
  } catch (error: MalformedException) {
    null
  }

  companion object {
    private val TITLES: Collator = Collator.getInstance(Locale.ROOT).apply { strength = Collator.PRIMARY }

    /** The latest use first (else the latest change), then by title, then by id: the web's order. */
    val ITEM_ORDER: Comparator<DecryptedItem> = Comparator { a, b ->
      b.lastActivity.compareTo(a.lastActivity)
        .takeIf { it != 0 }
        ?: TITLES.compare(a.content.common.title, b.content.common.title)
          .takeIf { it != 0 }
        ?: a.id.compareTo(b.id)
    }

    /**
     * A login saved with a new password: the old one goes into its history (newest first, at most
     * ten, the same password once). Anything else is [next] as it is.
     */
    fun withPasswordHistory(previous: ItemContent?, next: LoginContent, now: Long = System.currentTimeMillis()): LoginContent {
      if (previous !is LoginContent) return next
      if (previous.password.isEmpty() || previous.password == next.password) return next
      val history = listOf(PasswordHistoryEntry(previous.password, Time.iso(now))) +
        next.passwordHistory.filter { it.password != previous.password }
      return next.copy(passwordHistory = history.take(PASSWORD_HISTORY_MAX))
    }

    private const val PASSWORD_HISTORY_MAX = 10
  }
}
