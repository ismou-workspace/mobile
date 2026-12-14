package net.ismou.pass.vault.session

import net.ismou.pass.vault.RevisionConflictException
import net.ismou.pass.vault.TestSupport
import net.ismou.pass.vault.TestSupport.hex
import net.ismou.pass.vault.api.FakeTransport
import net.ismou.pass.vault.api.ItemRecord
import net.ismou.pass.vault.api.PassApi
import net.ismou.pass.vault.api.SettingsRecord
import net.ismou.pass.vault.api.VaultRecord
import net.ismou.pass.vault.api.Wire
import net.ismou.pass.vault.cache.CacheSnapshot
import net.ismou.pass.vault.cache.EncryptedCache
import net.ismou.pass.vault.cache.KeyWrapper
import net.ismou.pass.vault.crypto.VaultKey
import net.ismou.pass.vault.model.DecryptedItem
import net.ismou.pass.vault.model.LoginContent
import net.ismou.pass.vault.model.SettingsContent
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

/**
 * The cache follows the writes: after a write the cached records are the server's answer, and a
 * cache that holds nothing yet stays empty until a sync fills it.
 */
class CacheRefreshTest {
  @get:Rule
  val folder = TemporaryFolder()

  private val vectors = TestSupport.resource("pass-vectors.json")
  private val item = vectors.getJSONObject("aes-gcm-item-blob")
  private val itemKey = hex(item.getString("keyHex"))
  private val itemId = item.getString("itemId")
  private val vaultId = "1c7b8e63-2d7f-4a6b-8e44-3b2a1d8f9c22"

  /** Keeps the key as it is: the tests check the records, not the Keystore. */
  private val identity = object : KeyWrapper {
    override fun wrap(plain: ByteArray): ByteArray = plain
    override fun unwrap(wrapped: ByteArray): ByteArray = wrapped
  }

  private fun itemRecord(revision: Int = 5, trashedAt: String? = null, id: String = itemId) = ItemRecord(
    id = id,
    vaultId = vaultId,
    content = item.getString("blob"),
    revision = revision,
    trashedAt = trashedAt,
    createdAt = TestSupport.NOW,
    updatedAt = TestSupport.NOW,
  )

  private fun itemJson(record: ItemRecord) = Wire.itemRecordToJson(record).toString()

  private fun unlocked(transport: FakeTransport, cache: EncryptedCache): PassVault {
    val vault = PassVault(PassApi(transport) { "token" }, { 0L }, cache)
    vault.unlockWith(VaultKey(itemKey))
    return vault
  }

  private fun cacheWith(snapshot: CacheSnapshot?): EncryptedCache {
    val cache = EncryptedCache(folder.newFolder("pass"), identity)
    if (snapshot != null) cache.save(snapshot)
    return cache
  }

  private fun snapshot(items: List<ItemRecord> = listOf(itemRecord())) = CacheSnapshot(
    vaultKey = null,
    vaults = listOf(VaultRecord(vaultId, "v1.AAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAAAAAAAAAA", 1, TestSupport.NOW, TestSupport.NOW)),
    items = items,
    settings = null,
    savedAtMs = 1L,
  )

  private fun decrypted(revision: Int = 5) = DecryptedItem(
    id = itemId,
    vaultId = vaultId,
    revision = revision,
    trashedAt = null,
    createdAt = TestSupport.NOW,
    updatedAt = TestSupport.NOW,
    content = LoginContent(),
  )

  @Test
  fun anUpdateReplacesTheCachedItemWithTheRevisionTheServerKept() {
    val transport = FakeTransport()
    transport.reply(200, itemJson(itemRecord(revision = 6)))
    val cache = cacheWith(snapshot())

    unlocked(transport, cache).updateItem(decrypted(), LoginContent())

    val cached = cache.load()!!.items
    assertEquals(1, cached.size)
    assertEquals(6, cached[0].revision)
  }

  @Test
  fun aTrashedItemIsCachedAsTrashed() {
    val transport = FakeTransport()
    transport.reply(200, itemJson(itemRecord(revision = 6, trashedAt = TestSupport.NOW)))
    val cache = cacheWith(snapshot())

    unlocked(transport, cache).setTrashed(decrypted(), true)

    assertEquals(TestSupport.NOW, cache.load()!!.items.single().trashedAt)
  }

  @Test
  fun aCreatedItemJoinsTheCache() {
    val created = itemRecord(revision = 1, id = "0b1c2d3e-4f50-4617-8899-aabbccddeeff")
    val transport = FakeTransport()
    transport.reply(201, itemJson(created))
    val cache = cacheWith(snapshot())

    unlocked(transport, cache).createItem(vaultId, LoginContent())

    val ids = cache.load()!!.items.map { it.id }.toSet()
    assertEquals(setOf(itemId, created.id), ids)
  }

  @Test
  fun aDeletedItemLeavesTheCache() {
    val transport = FakeTransport()
    transport.reply(204)
    val cache = cacheWith(snapshot())

    unlocked(transport, cache).deleteItem(decrypted())

    assertTrue(cache.load()!!.items.isEmpty())
  }

  @Test
  fun savedSettingsReplaceTheCachedOnes() {
    val transport = FakeTransport()
    transport.reply(200, Wire.settingsToJson(SettingsRecord("v1.AAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAAAAAAAAAA", 3)).toString())
    val cache = cacheWith(snapshot())
    val vault = unlocked(transport, cache)

    vault.saveSettings(DecryptedSettings(SettingsContent(), 2), SettingsContent())

    assertEquals(3, cache.load()!!.settings!!.revision)
  }

  @Test
  fun aRefusedWriteLeavesTheCacheAsItWas() {
    val transport = FakeTransport()
    transport.reply(409, "{}")
    val cache = cacheWith(snapshot())

    assertThrows(RevisionConflictException::class.java) {
      unlocked(transport, cache).updateItem(decrypted(revision = 4), LoginContent())
    }

    assertEquals(5, cache.load()!!.items.single().revision)
  }

  @Test
  fun aWriteDoesNotFillAnEmptyCache() {
    val transport = FakeTransport()
    transport.reply(200, itemJson(itemRecord(revision = 6)))
    val cache = cacheWith(null)

    unlocked(transport, cache).updateItem(decrypted(), LoginContent())

    assertNull(cache.load())
  }

  @Test
  fun aSyncStoresEveryRecordTheServerHolds() {
    val transport = FakeTransport()
    transport.reply(404) // no vault key: the cache keeps none (the account is not set up)
    transport.reply(200, "[" + Wire.vaultRecordToJson(VaultRecord(vaultId, "v1.AAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAAAAAAAAAA", 1, TestSupport.NOW, TestSupport.NOW)) + "]")
    transport.reply(200, "[" + itemJson(itemRecord()) + "]")
    transport.reply(200, Wire.settingsToJson(SettingsRecord(null, 0)).toString())
    val cache = cacheWith(null)

    unlocked(transport, cache).syncCache()

    val stored = cache.load()
    assertNotNull(stored)
    assertNull(stored!!.vaultKey)
    assertEquals(listOf(vaultId), stored.vaults.map { it.id })
    assertEquals(listOf(itemId), stored.items.map { it.id })
  }

  @Test
  fun aNewVaultJoinsTheCache() {
    val transport = FakeTransport()
    transport.reply(201, Wire.vaultRecordToJson(VaultRecord("7d6c5b4a-3210-4fed-8ca9-0123456789ab", "v1.AAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAAAAAAAAAA", 1, TestSupport.NOW, TestSupport.NOW)).toString())
    val cache = cacheWith(snapshot())

    unlocked(transport, cache).createVault(net.ismou.pass.vault.model.VaultContent())

    assertEquals(2, cache.load()!!.vaults.size)
  }
}
