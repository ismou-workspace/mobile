package net.ismou.pass.vault.cache

import net.ismou.pass.vault.MalformedException
import net.ismou.pass.vault.api.ItemRecord
import net.ismou.pass.vault.api.SettingsRecord
import net.ismou.pass.vault.api.VaultKeyRecord
import net.ismou.pass.vault.api.VaultRecord
import net.ismou.pass.vault.api.Wire
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

/**
 * What the device has of the account from the server: the records exactly as the server keeps them,
 * every blob still encrypted. Autofill can list the logins offline and after the app process died;
 * reading them needs the vault key, which is unlocked (typed, or with biometrics: [BiometricUnlock]).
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
 * included, never decrypted), atomically (a temporary file, then a rename). It never holds the vault
 * key: that is only ever kept sealed, by [BiometricUnlock].
 */
class EncryptedCache(private val directory: File) {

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

  /** Removes the cached records (signing out). The biometric unlock is [BiometricUnlock.disable]'s to remove. */
  @Synchronized
  fun clear() {
    File(directory, SNAPSHOT_FILE).delete()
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
  }
}
