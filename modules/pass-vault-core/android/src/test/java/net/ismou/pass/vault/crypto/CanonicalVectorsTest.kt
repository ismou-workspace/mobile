package net.ismou.pass.vault.crypto

import net.ismou.pass.vault.DecryptionException
import net.ismou.pass.vault.TestSupport
import net.ismou.pass.vault.TestSupport.hex
import net.ismou.pass.vault.TestSupport.toHex
import net.ismou.pass.vault.WrongPasswordException
import net.ismou.pass.vault.WrongRecoveryKeyException
import net.ismou.pass.vault.api.PinUnlock
import net.ismou.pass.vault.api.VaultKeyRecord
import net.ismou.pass.vault.api.Wire
import net.ismou.pass.vault.model.ItemCodec
import net.ismou.pass.vault.model.LoginContent
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The cross-client vectors of pass/contracts/test/vectors/pass-vectors.json, byte for byte: the web
 * and this module must read each other's blobs. Argon2id is the slow part (64 MiB, 3 passes).
 */
class CanonicalVectorsTest {
  private val vectors = TestSupport.resource("pass-vectors.json")

  @Test
  fun argon2idThenHkdfGivesTheWebsMasterKey() {
    val v = vectors.getJSONObject("argon2id-master-key")
    val kdf = Wire.kdfFromJson(v.getJSONObject("kdf"))
    val started = System.nanoTime()
    val argon = Argon2id.derive(v.getString("password"), hex(v.getString("saltHex")), kdf)
    println("pass-vault: Argon2id (64 MiB, 3 passes, 4 lanes) took ${(System.nanoTime() - started) / 1_000_000} ms")
    assertEquals(v.getString("argon2idHex"), toHex(argon))
    assertEquals(v.getString("masterKeyHex"), toHex(Hkdf.expand(argon, "ismou-pass/master-key")))
  }

  @Test
  fun vaultKeyUnwrapsWithThePasswordAndWithTheRecoveryKey() {
    val v = vectors.getJSONObject("vault-key-wrap")
    val record = VaultKeyRecord(
      kdf = Wire.kdfFromJson(v.getJSONObject("kdf")),
      salt = net.ismou.pass.vault.crypto.Base64Url.encode(hex(v.getString("saltHex"))),
      byPassword = v.getString("byPassword"),
      byRecovery = v.getString("byRecovery"),
      revision = 0,
      createdAt = TestSupport.NOW,
      updatedAt = TestSupport.NOW,
    )
    assertEquals(v.getString("vaultKeyHex"), toHex(VaultKeys.unlockWithPassword(record, v.getString("password")).copyBytes()))
    assertEquals(v.getString("vaultKeyHex"), toHex(VaultKeys.unlockWithRecoveryKey(record, v.getString("recoveryKey")).copyBytes()))
    assertThrows(WrongPasswordException::class.java) { VaultKeys.unlockWithPassword(record, "not the password") }
    assertThrows(WrongRecoveryKeyException::class.java) { VaultKeys.unlockWithRecoveryKey(record, "AAAA-AAAA") }
  }

  @Test
  fun itemBlobOpensWithItsKeyAndItsIdOnly() {
    val v = vectors.getJSONObject("aes-gcm-item-blob")
    val key = hex(v.getString("keyHex"))
    val plain = Blob.open(key, v.getString("blob"), v.getString("aad"))
    assertEquals(v.getString("plaintextJson"), String(plain, Charsets.UTF_8))
    assertThrows(DecryptionException::class.java) { Blob.open(key, v.getString("blob"), v.getString("wrongAad")) }
    assertThrows(DecryptionException::class.java) { Blob.open(key.copyOf().also { it[0]++ }, v.getString("blob"), v.getString("aad")) }

    val item = ItemCodec.decode(String(plain, Charsets.UTF_8)) as LoginContent
    assertEquals("Example", item.common.title)
    assertEquals(listOf("https://example.com", "androidapp://net.example.app"), item.urls)
  }

  @Test
  fun recoveryKeyEncodesAndParsesAsTheWebDoes() {
    val v = vectors.getJSONObject("recovery-key")
    val bytes = hex(v.getString("bytesHex"))
    assertEquals(v.getString("text"), RecoveryKey.format(bytes))
    assertArrayEquals(bytes, RecoveryKey.parse(v.getString("text")))
    assertArrayEquals(bytes, RecoveryKey.parse(v.getString("typed")))
    assertEquals(null, RecoveryKey.parse("U" + v.getString("text").substring(1)))
    assertEquals(null, RecoveryKey.parse(v.getString("text").dropLast(1)))
  }

  @Test
  fun pinVerifierIsExactAndTheWrappedKeyOpens() {
    val v = vectors.getJSONObject("pin-unlock")
    val secret = Base64Url.encode(hex(v.getString("serverSecretHex")))
    val server = object : PinServer {
      override fun register(verifier: String): PinRegistration = error("Not registering in this test.")

      override fun secret(unlockKeyId: String, verifier: String): String {
        // The verifier the server is sent must be the web's, byte for byte.
        assertEquals(v.getString("verifierHex"), toHex(Base64Url.decode(verifier)))
        return secret
      }
    }
    val stored = PinUnlock(
      unlockKeyId = "5a1fc1a7-6b13-4e0a-8c88-6e5d4c3b2a66",
      salt = Base64Url.encode(hex(v.getString("saltHex"))),
      kdf = Wire.kdfFromJson(v.getJSONObject("kdf")),
      wrapped = v.getString("wrapped"),
    )
    assertTrue(Pin.isValid(v.getString("pin")))
    assertEquals(v.getString("vaultKeyHex"), toHex(Pin.unlock(stored, v.getString("pin"), server).copyBytes()))
  }
}
