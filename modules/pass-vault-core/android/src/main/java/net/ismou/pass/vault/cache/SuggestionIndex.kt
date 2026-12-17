package net.ismou.pass.vault.cache

import net.ismou.pass.vault.MalformedException
import net.ismou.pass.vault.model.DecryptedItem
import net.ismou.pass.vault.model.ItemType
import net.ismou.pass.vault.model.SiteTargets
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.IOException
import javax.crypto.Cipher
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * One item as the suggestion index keeps it: what the device may show of it while the vault is locked, and
 * nothing else. No password, TOTP secret, card number, note, passkey, custom field or history: those are only
 * ever read from the vault, unlocked. Trashed items are not kept at all.
 */
data class IndexedItem(
  override val id: String,
  override val kind: ItemType,
  override val title: String,
  /** A login's username (`""` for the other kinds). */
  override val username: String,
  /** A login's addresses (`https://…`, `androidapp://…`); empty for the other kinds. */
  override val urls: List<String>,
) : SiteTargets {
  override val isTrashed: Boolean get() = false

  companion object {
    /** The entries of [items]: every item but the trashed ones, with the fields above only. */
    fun of(items: List<DecryptedItem>): List<IndexedItem> = items
      .filterNot { it.isTrashed }
      .map { IndexedItem(it.id, it.kind, it.title, it.username, it.urls) }
  }
}

/**
 * The index's plain form, as JSON: `{"version":1,"items":[{id, kind, title, username, urls}]}`. Its keys are
 * the only ones written: [IndexedItem] has no other field to write.
 */
object SuggestionCodec {
  const val VERSION = 1

  fun encode(entries: List<IndexedItem>): String {
    val items = JSONArray()
    for (entry in entries) {
      items.put(
        JSONObject()
          .put("id", entry.id)
          .put("kind", entry.kind.wire)
          .put("title", entry.title)
          .put("username", entry.username)
          .put("urls", JSONArray(entry.urls)),
      )
    }
    return JSONObject().put("version", VERSION).put("items", items).toString()
  }

  /** The entries of [text]; a damaged or another version is a [MalformedException]. */
  fun decode(text: String): List<IndexedItem> {
    val json = JSONObject(text)
    if (json.optInt("version", -1) != VERSION) throw MalformedException("version")
    val items = json.optJSONArray("items") ?: throw MalformedException("items")
    return (0 until items.length()).map { index ->
      val o = items.getJSONObject(index)
      val urls = o.getJSONArray("urls")
      IndexedItem(
        id = o.getString("id"),
        kind = ItemType.entries.firstOrNull { it.wire == o.getString("kind") } ?: throw MalformedException("kind"),
        title = o.getString("title"),
        username = o.getString("username"),
        urls = (0 until urls.length()).map { urls.getString(it) },
      )
    }
  }
}

/** The key the index is sealed with: an AES-256-GCM key of the device's store, without any user authentication. */
interface IndexKeyStore {
  /** The current key, or `null` when there is none. */
  fun key(): SecretKey?

  /** A new key, replacing any old one. */
  fun createKey(): SecretKey

  /** Deletes the key. */
  fun deleteKey()
}

/**
 * The suggestion index, sealed on this device: the file `suggestions.bin` in [directory] (`iv + ciphertext`,
 * AES-256-GCM, the authenticated data names the format). It is on when its file exists: [save] turns it on,
 * [delete] turns it off. It is opened only through [load], which deletes it when it can't be opened.
 *
 * Callers keep it in step with the vault: the vault writes it while unlocked, and the locked autofill reads it.
 */
class SuggestionIndex(private val directory: File, private val keys: IndexKeyStore) {
  /** Whether the index is on (its file is kept). */
  val isEnabled: Boolean get() = file().exists()

  /** Seals [entries] into the index: the index is on afterwards. */
  @Synchronized
  fun save(entries: List<IndexedItem>) {
    val key = keys.key() ?: keys.createKey()
    val cipher = Cipher.getInstance(TRANSFORMATION).apply {
      init(Cipher.ENCRYPT_MODE, key)
      updateAAD(AAD)
    }
    val sealed = cipher.doFinal(SuggestionCodec.encode(entries).toByteArray(Charsets.UTF_8))
    writeAtomically(cipher.iv + sealed)
  }

  /**
   * The entries of the index, or `null` when it is off. An index that can't be opened (a damaged file, a key
   * gone or changed) is deleted and answers `null`: the locked autofill then offers only the unlock.
   */
  @Synchronized
  fun load(): List<IndexedItem>? {
    val file = file()
    if (!file.exists()) return null
    val stored = file.readBytes()
    val key = keys.key()
    if (key == null || stored.size <= IV_BYTES) {
      delete()
      return null
    }
    return try {
      val cipher = Cipher.getInstance(TRANSFORMATION).apply {
        init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(TAG_BITS, stored.copyOfRange(0, IV_BYTES)))
        updateAAD(AAD)
      }
      SuggestionCodec.decode(String(cipher.doFinal(stored.copyOfRange(IV_BYTES, stored.size)), Charsets.UTF_8))
    } catch (error: Exception) {
      // The class only: the content is what must not leak.
      delete()
      null
    }
  }

  /** Turns the index off: its file and its key are deleted. */
  @Synchronized
  fun delete() {
    file().delete()
    keys.deleteKey()
  }

  private fun writeAtomically(bytes: ByteArray) {
    directory.mkdirs()
    val target = file()
    val temporary = File(directory, "${target.name}.tmp")
    temporary.writeBytes(bytes)
    if (target.exists()) target.delete()
    if (!temporary.renameTo(target)) {
      temporary.delete()
      throw IOException("The suggestion index could not be saved.")
    }
  }

  private fun file(): File = File(directory, FILE)

  companion object {
    const val FILE = "suggestions.bin"
    const val TRANSFORMATION = "AES/GCM/NoPadding"
    const val IV_BYTES = 12
    const val TAG_BITS = 128
    private val AAD = "net.ismou.pass.suggestions.v1".toByteArray(Charsets.UTF_8)
  }
}
