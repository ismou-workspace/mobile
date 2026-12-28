package net.ismou.pass.vault.cache

import net.ismou.pass.vault.TestSupport.hex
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
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey

/** A JVM double of the Keystore key: the key is held in memory (the Android one is [AndroidBiometricKeys]). */
private class MemoryKeys : BiometricKeyStore {
  private var current: SecretKey? = null

  override fun key(): SecretKey? = current

  override fun createKey(): SecretKey =
    KeyGenerator.getInstance("AES").apply { init(256) }.generateKey().also { current = it }

  override fun deleteKey() {
    current = null
  }
}

class BiometricUnlockTest {
  private lateinit var directory: File
  private lateinit var keys: MemoryKeys
  private lateinit var unlock: BiometricUnlock
  private var now = 1_800_000_000_000L
  private val raw = hex("101112131415161718191a1b1c1d1e1f202122232425262728292a2b2c2d2e2f")

  @Before
  fun setUp() {
    directory = Files.createTempDirectory("pass-biometric").toFile()
    keys = MemoryKeys()
    unlock = BiometricUnlock(directory, keys) { now }
  }

  @After
  fun removeDirectory() {
    directory.deleteRecursively()
  }

  private fun enableWith(key: ByteArray) {
    unlock.passwordUsed()
    val cipher = unlock.enrollCipher()
    unlock.seal(cipher, VaultKey(key))
  }

  @Test
  fun aSealedVaultKeyOpensWithItsCipher() {
    assertFalse(unlock.isEnabled)
    assertNull(unlock.unlockCipher())

    enableWith(raw)
    assertTrue(unlock.isEnabled)

    val cipher = unlock.unlockCipher()!!
    assertArrayEquals(raw, unlock.open(cipher).copyBytes())
  }

  @Test
  fun theSealedFormHoldsNoPlainKey() {
    enableWith(raw)
    val onDisk = File(directory, BiometricUnlock.FILE).readBytes()
    // IV and tag around the ciphertext: never the raw key's bytes.
    assertTrue(onDisk.size > raw.size)
    assertFalse(String(onDisk, Charsets.ISO_8859_1).contains(String(raw, Charsets.ISO_8859_1)))
  }

  @Test
  fun aCancelledEnrolmentLeavesBiometricUnlockOff() {
    enableWith(raw)
    // A new enrolment, its prompt cancelled: nothing is sealed any more, so biometric unlock is off.
    unlock.enrollCipher()
    assertFalse(unlock.isEnabled)
    assertNull(unlock.unlockCipher())
    assertFalse(File(directory, BiometricUnlock.FILE).exists())
  }

  @Test
  fun disableRemovesTheSealedKeyAndItsKey() {
    enableWith(raw)
    unlock.disable()
    assertFalse(unlock.isEnabled)
    assertNull(keys.key())
    assertNull(unlock.unlockCipher())
  }

  @Test
  fun aSealedKeyWithoutItsKeyIsForgotten() {
    enableWith(raw)
    keys.deleteKey()
    assertNull(unlock.unlockCipher())
    assertFalse(unlock.isEnabled)
  }

  @Test
  fun aDamagedSealedKeyIsForgotten() {
    File(directory, BiometricUnlock.FILE).writeBytes(ByteArray(BiometricUnlock.IV_BYTES))
    assertNull(unlock.unlockCipher())
    assertFalse(unlock.isEnabled)
  }

  @Test
  fun aSecondEnrolmentReplacesTheFirst() {
    enableWith(raw)
    val other = ByteArray(32) { 7 }
    enableWith(other)
    assertArrayEquals(other, unlock.open(unlock.unlockCipher()!!).copyBytes())
  }

  @Test
  fun thePasswordIsDueAfterTwoWeeksAndTheSealedKeyStays() {
    enableWith(raw)
    now += BiometricUnlock.TTL_MS - 1
    assertFalse(unlock.isPasswordDue())
    now += 1
    assertTrue(unlock.isPasswordDue())
    assertNull(unlock.unlockCipher())
    assertTrue(unlock.isEnabled)
    unlock.passwordUsed()
    assertArrayEquals(raw, unlock.open(unlock.unlockCipher()!!).copyBytes())
  }

  @Test
  fun aClockSetBackAsksForThePassword() {
    enableWith(raw)
    now -= 1
    assertTrue(unlock.isPasswordDue())
    assertNull(unlock.unlockCipher())
  }

  @Test
  fun enrollingAgainDoesNotRestartTheTwoWeeks() {
    enableWith(raw)
    now += BiometricUnlock.TTL_MS
    val cipher = unlock.enrollCipher()
    unlock.seal(cipher, VaultKey(raw))
    assertNull(unlock.unlockCipher())
  }
}
