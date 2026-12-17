package net.ismou.pass.vault.cache

import net.ismou.pass.vault.TestSupport
import net.ismou.pass.vault.TestSupport.hex
import net.ismou.pass.vault.api.ItemRecord
import net.ismou.pass.vault.api.SettingsRecord
import net.ismou.pass.vault.api.VaultRecord
import net.ismou.pass.vault.crypto.Blob
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import java.io.File
import java.nio.file.Files

class EncryptedCacheTest {
  private lateinit var directory: File

  @Before
  fun makeDirectory() {
    directory = Files.createTempDirectory("pass-cache").toFile()
  }

  @After
  fun removeDirectory() {
    directory.deleteRecursively()
  }

  private val item = ItemRecord(
    id = "3f2c9a1e-5b7d-4c8e-9a0f-1234567890ab",
    vaultId = "1c7b8e63-2d7f-4a6b-8e44-3b2a1d8f9c22",
    content = TestSupport.resource("pass-vectors.json").getJSONObject("aes-gcm-item-blob").getString("blob"),
    revision = 7,
    trashedAt = null,
    createdAt = TestSupport.NOW,
    updatedAt = TestSupport.NOW,
  )

  @Test
  fun theCacheHoldsTheServersRecordsAndNoPlainText() {
    val cache = EncryptedCache(directory)
    cache.save(
      CacheSnapshot(
        vaultKey = null,
        vaults = listOf(VaultRecord("1c7b8e63-2d7f-4a6b-8e44-3b2a1d8f9c22", "v1.AAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAAAAAAAAAA", 1, TestSupport.NOW, TestSupport.NOW)),
        items = listOf(item),
        settings = SettingsRecord(null, 0),
        savedAtMs = 42L,
      ),
    )
    val onDisk = File(directory, EncryptedCache.SNAPSHOT_FILE).readText(Charsets.UTF_8)
    assertFalse(onDisk.contains("Example"))
    assertFalse(onDisk.contains("correct horse battery staple"))

    val loaded = cache.load()!!
    assertEquals(1, loaded.items.size)
    assertEquals(item, loaded.items[0])
    assertEquals(42L, loaded.savedAtMs)
  }

  @Test
  fun aDamagedCacheIsDroppedNotFatal() {
    val cache = EncryptedCache(directory)
    File(directory, EncryptedCache.SNAPSHOT_FILE).writeText("{not json")
    assertNull(cache.load())
    assertFalse(File(directory, EncryptedCache.SNAPSHOT_FILE).exists())
  }

  @Test
  fun clearingTheCacheRemovesTheRecords() {
    val cache = EncryptedCache(directory)
    cache.save(CacheSnapshot(null, emptyList(), listOf(item), null, 0L))
    cache.clear()
    assertNull(cache.load())
  }

  @Test
  fun theBlobsInTheCacheStillOpenWithTheirKey() {
    val cache = EncryptedCache(directory)
    cache.save(CacheSnapshot(null, emptyList(), listOf(item), null, 0L))
    val stored = cache.load()!!.items.single()
    val plain = Blob.open(hex("101112131415161718191a1b1c1d1e1f202122232425262728292a2b2c2d2e2f"), stored.content, "pass:item:${item.id}")
    assertTrue(String(plain, Charsets.UTF_8).contains("\"title\":\"Example\""))
  }
}
