package net.ismou.pass.vault.cache

import net.ismou.pass.vault.MalformedException
import net.ismou.pass.vault.api.ItemRecord
import net.ismou.pass.vault.api.SettingsRecord
import net.ismou.pass.vault.api.VaultKeyRecord
import net.ismou.pass.vault.api.VaultRecord
import net.ismou.pass.vault.api.Wire
import net.ismou.pass.vault.crypto.VaultKey
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

/**
 * What the device has of the account from the server: the records exactly as the server keeps them,
 * every blob still encrypted. Autofill can list the logins offline and after the app process died;
 * reading them needs the vault key, which is unlocked (typed, or restored from [EncryptedCache.restoreVaultKey]).
 */
data class CacheSnapshot(
  val vaultKey: VaultKeyRecord?,
  val vaults: List<VaultRecord>,
  val items: List<ItemRecord>,
  val settings: SettingsRecord?,
  val savedAtMs: Long,
)

/**
 * The encrypted local cache, in the app's private directory. It writes the server's records (blobs
 * included, never decrypted), atomically (a temporary file, then a rename). The vault key is
 * persisted only through [persistVaultKey], wrapped by a [KeyWrapper]: never in the clear.
 */
class EncryptedCache(private val directory: File, private val wrapper: KeyWrapper) {

  /** Replaces the cached records with [snapshot]. */
  @Synchronized
  fun save(snapshot: CacheSnapshot) {
    directory.mkdirs()
    val json = JSONObject()
      .put("savedAtMs", snapshot.savedAtMs)
      .put("vaultKey", snapshot.vaultKey?.let { Wire.vaultKeyRecordToJson(it) } ?: JSONObject.NULL)
      .put("vaults", JSONArray(snapshot.vaults.map { Wire.vaultRecordToJson(it) }))
      .put("items", JSONArray(snapshot.items.map { Wire.itemRecordToJson(it) }))
      .put("settings", snapshot.settings?.let { Wire.settingsToJson(it) } ?: JSONObject.NULL)
    writeAtomically(File(directory, SNAPSHOT_FILE), json.toString().toByteArray(Charsets.UTF_8))
  }

  /** The cached records, or `null` when none are cached or the cache is damaged (then it is dropped). */
  @Synchronized
  fun load(): CacheSnapshot? {
    val file = File(directory, SNAPSHOT_FILE)
    if (!file.exists()) return null
    return try {
      val o = Wire.parse(file.readText(Charsets.UTF_8))
      CacheSnapshot(
        vaultKey = if (o.isNull("vaultKey")) null else Wire.vaultKeyRecordFromJson(o.getJSONObject("vaultKey")),
        vaults = array(o, "vaults").map { Wire.vaultRecordFromJson(it) },
        items = array(o, "items").map { Wire.itemRecordFromJson(it) },
        settings = if (o.isNull("settings")) null else Wire.settingsFromJson(o.getJSONObject("settings")),
        savedAtMs = o.getLong("savedAtMs"),
      )
    } catch (error: Exception) {
      // Damaged, or written by another version: it is only a cache, the server has the records.
      clear()
      null
    }
  }

  /** Keeps the vault key on the device, wrapped. Only when the person asks for it: the default is none. */
  @Synchronized
  fun persistVaultKey(key: VaultKey) {
    val raw = key.copyBytes()
    try {
      directory.mkdirs()
      writeAtomically(File(directory, KEY_FILE), wrapper.wrap(raw))
    } finally {
      raw.fill(0)
    }
  }

  /** The persisted vault key, unwrapped, or `null` when none is kept or it can no longer be unwrapped. */
  @Synchronized
  fun restoreVaultKey(): VaultKey? {
    val file = File(directory, KEY_FILE)
    if (!file.exists()) return null
    val raw = try {
      wrapper.unwrap(file.readBytes())
    } catch (error: Exception) {
      forgetVaultKey()
      return null
    }
    return try {
      VaultKey(raw)
    } finally {
      raw.fill(0)
    }
  }

  /** Forgets the persisted vault key (locking for good, or signing out). */
  @Synchronized
  fun forgetVaultKey() {
    File(directory, KEY_FILE).delete()
  }

  /** Removes everything cached, the key included. */
  @Synchronized
  fun clear() {
    File(directory, SNAPSHOT_FILE).delete()
    forgetVaultKey()
  }

  private fun array(o: JSONObject, key: String): List<JSONObject> {
    val array = o.optJSONArray(key) ?: throw MalformedException(key)
    return (0 until array.length()).map { array.getJSONObject(it) }
  }

  private fun writeAtomically(target: File, bytes: ByteArray) {
    val temporary = File(directory, "${target.name}.tmp")
    temporary.writeBytes(bytes)
    if (target.exists()) target.delete()
    if (!temporary.renameTo(target)) {
      temporary.delete()
      throw java.io.IOException("The cache could not be written.")
    }
  }

  companion object {
    const val SNAPSHOT_FILE = "pass-cache.json"
    const val KEY_FILE = "vault-key.bin"
  }
}
