package net.ismou.pass.vault.cache

import net.ismou.pass.vault.TestSupport
import net.ismou.pass.vault.TestSupport.hex
import net.ismou.pass.vault.api.ItemRecord
import net.ismou.pass.vault.api.SettingsRecord
import net.ismou.pass.vault.api.VaultRecord
import net.ismou.pass.vault.crypto.Blob
import net.ismou.pass.vault.crypto.VaultKey
import org.junit.After
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import java.io.File
import java.nio.file.Files
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** A JVM double of the Keystore key: AES-GCM with a key held in memory (the Android one is [KeystoreKeyWrapper]). */
private class MemoryKeyWrapper : KeyWrapper {
  private val key: SecretKey = KeyGenerator.getInstance("AES").apply { init(256) }.generateKey()

  override fun wrap(plain: ByteArray): ByteArray {
    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(Cipher.ENCRYPT_MODE, key)
    return cipher.iv + cipher.doFinal(plain)
  }

  override fun unwrap(wrapped: ByteArray): ByteArray {
    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(128, wrapped.copyOfRange(0, 12)))
    return cipher.doFinal(wrapped.copyOfRange(12, wrapped.size))
  }
}

class EncryptedCacheTest {
  private lateinit var directory: File
  private val wrapper = MemoryKeyWrapper()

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
    val cache = EncryptedCache(directory, wrapper)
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
  fun theVaultKeyIsPersistedOnlyWrapped() {
    val cache = EncryptedCache(directory, wrapper)
    val raw = hex("101112131415161718191a1b1c1d1e1f202122232425262728292a2b2c2d2e2f")
    cache.persistVaultKey(VaultKey(raw))

    // The wrapped form carries an IV and a tag: never the raw key's bytes.
    val onDisk = File(directory, EncryptedCache.KEY_FILE).readBytes()
    assertTrue(onDisk.size > raw.size)
    assertFalse(String(onDisk, Charsets.ISO_8859_1).contains(String(raw, Charsets.ISO_8859_1)))
    assertArrayEquals(raw, cache.restoreVaultKey()!!.copyBytes())

    cache.forgetVaultKey()
    assertNull(cache.restoreVaultKey())
  }

  @Test
  fun aDamagedCacheIsDroppedNotFatal() {
    val cache = EncryptedCache(directory, wrapper)
    File(directory, EncryptedCache.SNAPSHOT_FILE).writeText("{not json")
    assertNull(cache.load())
    assertFalse(File(directory, EncryptedCache.SNAPSHOT_FILE).exists())
  }

  @Test
  fun aKeyThatNoLongerUnwrapsIsForgotten() {
    val cache = EncryptedCache(directory, wrapper)
    cache.persistVaultKey(VaultKey(ByteArray(32)))
    val other = EncryptedCache(directory, MemoryKeyWrapper())
    assertNull(other.restoreVaultKey())
    assertFalse(File(directory, EncryptedCache.KEY_FILE).exists())
  }

  @Test
  fun theBlobsInTheCacheStillOpenWithTheirKey() {
    val cache = EncryptedCache(directory, wrapper)
    cache.save(CacheSnapshot(null, emptyList(), listOf(item), null, 0L))
    val stored = cache.load()!!.items.single()
    val plain = Blob.open(hex("101112131415161718191a1b1c1d1e1f202122232425262728292a2b2c2d2e2f"), stored.content, "pass:item:${item.id}")
    assertTrue(String(plain, Charsets.UTF_8).contains("\"title\":\"Example\""))
  }
}
