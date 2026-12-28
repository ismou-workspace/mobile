package net.ismou.pass.vault.session

import net.ismou.pass.vault.LockedException
import net.ismou.pass.vault.TestSupport
import net.ismou.pass.vault.TestSupport.hex
import net.ismou.pass.vault.api.FakeTransport
import net.ismou.pass.vault.api.ItemRecord
import net.ismou.pass.vault.api.PassApi
import net.ismou.pass.vault.api.VaultRecord
import net.ismou.pass.vault.cache.CacheSnapshot
import net.ismou.pass.vault.cache.EncryptedCache
import net.ismou.pass.vault.cache.MemoryIndexKeys
import net.ismou.pass.vault.cache.SuggestionIndex
import net.ismou.pass.vault.crypto.VaultKey
import net.ismou.pass.vault.model.DecryptedItem
import net.ismou.pass.vault.model.LoginContent
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

/** The suggestion index follows the unlocked vault: written from the cache when on, kept in step with each write. */
class SuggestionsTest {
  @get:Rule
  val folder = TemporaryFolder()

  private val vectors = TestSupport.resource("pass-vectors.json")
  private val item = vectors.getJSONObject("aes-gcm-item-blob")
  private val itemKey = hex(item.getString("keyHex"))
  private val itemId = item.getString("itemId")
  private val vaultId = "1c7b8e63-2d7f-4a6b-8e44-3b2a1d8f9c22"

  private fun itemRecord(trashedAt: String? = null) = ItemRecord(
    id = itemId,
    vaultId = vaultId,
    content = item.getString("blob"),
    revision = 5,
    trashedAt = trashedAt,
    createdAt = TestSupport.NOW,
    updatedAt = TestSupport.NOW,
  )

  private fun cacheWith(items: List<ItemRecord>): EncryptedCache {
    val cache = EncryptedCache(folder.newFolder("pass"))
    cache.save(
      CacheSnapshot(
        vaultKey = null,
        vaults = listOf(VaultRecord(vaultId, "v1.AAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAAAAAAAAAA", 1, TestSupport.NOW, TestSupport.NOW)),
        items = items,
        settings = null,
        savedAtMs = 1L,
      ),
    )
    return cache
  }

  private fun decrypted() = DecryptedItem(
    id = itemId,
    vaultId = vaultId,
    revision = 5,
    trashedAt = null,
    createdAt = TestSupport.NOW,
    updatedAt = TestSupport.NOW,
    content = LoginContent(),
  )

  private fun vault(transport: FakeTransport, cache: EncryptedCache, index: SuggestionIndex, unlocked: Boolean = true): PassVault {
    val vault = PassVault(PassApi(transport) { "token" }, { 0L }, cache, index)
    if (unlocked) vault.unlockWith(VaultKey(itemKey))
    return vault
  }

  @Test
  fun turningItOnWritesTheUnlockedCacheAndNeedsTheVaultUnlocked() {
    val index = SuggestionIndex(folder.root.resolve("pass"), MemoryIndexKeys())
    val cache = cacheWith(listOf(itemRecord()))

    assertThrows(LockedException::class.java) { vault(FakeTransport(), cache, index, unlocked = false).setSuggestionsEnabled(true) }
    assertFalse(index.isEnabled)

    vault(FakeTransport(), cache, index).setSuggestionsEnabled(true)
    assertEquals(listOf(itemId), index.load()!!.map { it.id })
  }

  @Test
  fun aTrashedItemIsNotIndexed() {
    val index = SuggestionIndex(folder.root.resolve("pass"), MemoryIndexKeys())
    val cache = cacheWith(listOf(itemRecord(trashedAt = TestSupport.NOW)))

    vault(FakeTransport(), cache, index).setSuggestionsEnabled(true)
    assertTrue(index.load()!!.isEmpty())
  }

  @Test
  fun aDeletedItemLeavesTheIndexWithTheCache() {
    val index = SuggestionIndex(folder.root.resolve("pass"), MemoryIndexKeys())
    val cache = cacheWith(listOf(itemRecord()))
    val transport = FakeTransport()
    transport.reply(204)
    val vault = vault(transport, cache, index)
    vault.setSuggestionsEnabled(true)

    vault.deleteItem(decrypted())

    assertTrue(index.load()!!.isEmpty())
  }

  @Test
  fun turningItOffDeletesIt() {
    val index = SuggestionIndex(folder.root.resolve("pass"), MemoryIndexKeys())
    val vault = vault(FakeTransport(), cacheWith(listOf(itemRecord())), index)
    vault.setSuggestionsEnabled(true)

    vault.setSuggestionsEnabled(false)
    assertFalse(index.isEnabled)
    assertFalse(vault.suggestionsEnabled)
  }

  @Test
  fun aWriteDoesNotTurnItOnWhileItIsOff() {
    val index = SuggestionIndex(folder.root.resolve("pass"), MemoryIndexKeys())
    val transport = FakeTransport()
    transport.reply(204)
    val vault = vault(transport, cacheWith(listOf(itemRecord())), index)

    vault.deleteItem(decrypted())

    assertFalse(index.isEnabled)
  }
}
