package net.ismou.pass.vault.session

import net.ismou.pass.vault.DecryptionException
import net.ismou.pass.vault.LockedException
import net.ismou.pass.vault.RevisionConflictException
import net.ismou.pass.vault.TestSupport
import net.ismou.pass.vault.TestSupport.hex
import net.ismou.pass.vault.WrongPasswordException
import net.ismou.pass.vault.WrongRecoveryKeyException
import net.ismou.pass.vault.api.ItemRecord
import net.ismou.pass.vault.api.PassApi
import net.ismou.pass.vault.api.VaultKeyRecord
import net.ismou.pass.vault.api.Wire
import net.ismou.pass.vault.api.FakeTransport
import net.ismou.pass.vault.crypto.Aad
import net.ismou.pass.vault.crypto.Base64Url
import net.ismou.pass.vault.crypto.Blob
import net.ismou.pass.vault.crypto.VaultKey
import net.ismou.pass.vault.model.Common
import net.ismou.pass.vault.model.DecryptedItem
import net.ismou.pass.vault.model.ItemCodec
import net.ismou.pass.vault.model.LoginContent
import net.ismou.pass.vault.model.PasswordHistoryEntry
import net.ismou.pass.vault.model.RecordCodec
import net.ismou.pass.vault.model.Time
import net.ismou.pass.vault.model.SettingsContent
import net.ismou.pass.vault.api.SettingsRecord
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

class PassVaultTest {
  private val vectors = TestSupport.resource("pass-vectors.json")
  private val wrap = vectors.getJSONObject("vault-key-wrap")
  private val item = vectors.getJSONObject("aes-gcm-item-blob")
  private val itemKey = hex(item.getString("keyHex"))
  private val itemId = item.getString("itemId")
  private val vaultId = "1c7b8e63-2d7f-4a6b-8e44-3b2a1d8f9c22"
  private val changedAtMs = 1_800_000_000_000L

  private fun canonicalRecord() = VaultKeyRecord(
    kdf = Wire.kdfFromJson(wrap.getJSONObject("kdf")),
    salt = Base64Url.encode(hex(wrap.getString("saltHex"))),
    byPassword = wrap.getString("byPassword"),
    byRecovery = wrap.getString("byRecovery"),
    revision = 0,
    createdAt = TestSupport.NOW,
    updatedAt = TestSupport.NOW,
  )

  private fun itemRecord(revision: Int = 5) = ItemRecord(
    id = itemId,
    vaultId = vaultId,
    content = item.getString("blob"),
    revision = revision,
    trashedAt = null,
    createdAt = TestSupport.NOW,
    updatedAt = TestSupport.NOW,
  )

  private fun vaultWith(transport: FakeTransport, clock: () -> Long = { 0L }) =
    PassVault(PassApi(transport) { "token" }, clock)

  @Test
  fun aWrongPasswordLeavesTheVaultLocked() {
    val vault = vaultWith(FakeTransport())
    assertThrows(WrongPasswordException::class.java) { vault.unlock(canonicalRecord(), "wrong") }
    assertEquals(VaultState.Locked, vault.state)
    assertNull(vault.idleMillis())
  }

  @Test
  fun thePasswordUnlocksAndLockForgetsTheKey() {
    val vault = vaultWith(FakeTransport())
    vault.unlock(canonicalRecord(), wrap.getString("password"))
    assertTrue(vault.state is VaultState.Unlocked)
    vault.lock()
    assertEquals(VaultState.Locked, vault.state)
    assertThrows(LockedException::class.java) { vault.decryptItems(listOf(itemRecord())) }
  }

  @Test
  fun storedItemsDecryptSortedAndUnreadableOnesAreCounted() {
    val vault = vaultWith(FakeTransport())
    vault.unlockWith(VaultKey(itemKey))
    val tampered = itemRecord().copy(id = "6f0d2b7c-1e3a-4b5c-8d9e-0f1a2b3c4d5e")
    val snapshot = vault.decryptItems(listOf(itemRecord(), tampered))
    assertEquals(1, snapshot.items.size)
    assertEquals(1, snapshot.unreadable)
    assertEquals("Example", (snapshot.items[0].content as LoginContent).common.title)
    assertEquals(5, snapshot.items[0].revision)
  }

  @Test
  fun aSavedItemKeepsTheFieldsThisClientDoesNotKnowAndNamesTheRevisionRead() {
    val transport = FakeTransport()
    transport.reply(200, Wire.itemRecordToJson(itemRecord(revision = 6)).toString())
    val vault = vaultWith(transport)
    vault.unlockWith(VaultKey(itemKey))

    // An item as a newer client wrote it: an unknown key at the top level.
    val json = JSONObject(item.getString("plaintextJson")).put("futureKey", JSONObject().put("x", 1))
    val content = ItemCodec.decode(json.toString()) as LoginContent
    val read = DecryptedItem(itemId, vaultId, 5, null, TestSupport.NOW, TestSupport.NOW, content)
    val edited = content.copy(common = content.common.copy(title = "Renamed"))
    vault.updateItem(read, edited)

    val sent = JSONObject(transport.requests.single().body!!)
    assertEquals(5, sent.getInt("revision"))
    val plain = Blob.open(itemKey, sent.getString("content"), Aad.item(itemId))
    val written = JSONObject(String(plain, Charsets.UTF_8))
    assertEquals("Renamed", written.getString("title"))
    assertEquals(1, written.getJSONObject("futureKey").getInt("x"))
  }

  @Test
  fun aWriteOverAStaleRevisionIsAConflict() {
    val transport = FakeTransport()
    transport.reply(409)
    val vault = vaultWith(transport)
    vault.unlockWith(VaultKey(itemKey))
    val read = vault.decryptItems(listOf(itemRecord())).items.single()
    assertThrows(RevisionConflictException::class.java) {
      vault.updateItem(read, read.content)
    }
  }

  @Test
  fun theIdleTimeCountsFromTheLastActivityAndTheCallerLocks() {
    var now = 0L
    val vault = vaultWith(FakeTransport()) { now }
    vault.unlockWith(VaultKey(itemKey))
    now = 10_000L
    assertEquals(10_000L, vault.idleMillis())
    vault.touch()
    now = 12_000L
    assertEquals(2_000L, vault.idleMillis())
  }

  @Test
  fun aNewMasterPasswordRewrapsTheSameKey() {
    val transport = FakeTransport()
    transport.reply(200, Wire.vaultKeyRecordToJson(canonicalRecord().copy(revision = 1)).toString())
    val vault = vaultWith(transport)
    vault.unlock(canonicalRecord(), wrap.getString("password"))
    vault.setPassword(canonicalRecord(), "a new master password")

    val sent = JSONObject(transport.requests.single().body!!)
    assertEquals(0, sent.getInt("revision"))
    val rewritten = VaultKeyRecord(
      kdf = Wire.kdfFromJson(sent.getJSONObject("kdf")),
      salt = sent.getString("salt"),
      byPassword = sent.getString("byPassword"),
      byRecovery = sent.getString("byRecovery"),
      revision = 1,
      createdAt = TestSupport.NOW,
      updatedAt = TestSupport.NOW,
    )
    val reopened = vaultWith(FakeTransport())
    reopened.unlock(rewritten, "a new master password")
    assertEquals(wrap.getString("vaultKeyHex"), vaultKeyHex(reopened))
    assertThrows(WrongPasswordException::class.java) { vaultWith(FakeTransport()).unlock(rewritten, wrap.getString("password")) }
  }

  @Test
  fun theSettingsSaveOverTheirRevisionAndUnreadableOnesFallBackToDefaults() {
    val transport = FakeTransport()
    transport.reply(200, Wire.settingsToJson(SettingsRecord(null, 0)).toString())
    transport.reply(200, Wire.settingsToJson(SettingsRecord("v1.AAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAAAAAAAAAA", 2)).toString())
    transport.reply(200, Wire.settingsToJson(SettingsRecord("v1.AAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAAAAAAAAAA", 3)).toString())
    val vault = vaultWith(transport)
    vault.unlockWith(VaultKey(itemKey))
    val defaults = vault.settings()
    assertEquals(0, defaults.revision)
    assertEquals(true, defaults.content.siteIcons)

    // A saved record this key can't open: the defaults stand in, the revision stays.
    val unreadable = vault.settings()
    assertEquals(2, unreadable.revision)
    assertEquals(emptyList<String>(), unreadable.content.neverSave)

    vault.saveSettings(unreadable, SettingsContent(neverSave = listOf("example.org")))
    val sent = JSONObject(transport.requests.last().body!!)
    assertEquals(2, sent.getInt("revision"))
    val saved = RecordCodec.decodeSettings(String(Blob.open(itemKey, sent.getString("content"), Aad.SETTINGS), Charsets.UTF_8))
    assertEquals(listOf("example.org"), saved.neverSave)
  }

  @Test
  fun aPasswordChangedKeepsTheOldOneInTheHistoryNewestFirstAtMostTen() {
    val previous = LoginContent(common = Common(title = "x"), password = "old")
    val next = previous.copy(password = "new", passwordHistory = listOf(PasswordHistoryEntry("older", TestSupport.NOW)))
    val saved = PassVault.withPasswordHistory(previous, next, 0L)
    assertEquals(listOf("old", "older"), saved.passwordHistory.map { it.password })

    val unchanged = PassVault.withPasswordHistory(previous, previous.copy(common = previous.common.copy(title = "y")))
    assertEquals(emptyList<PasswordHistoryEntry>(), unchanged.passwordHistory)

    val many = List(10) { PasswordHistoryEntry("p$it", TestSupport.NOW) }
    val capped = PassVault.withPasswordHistory(previous, previous.copy(password = "new", passwordHistory = many), 0L)
    assertEquals(10, capped.passwordHistory.size)
    assertEquals("old", capped.passwordHistory.first().password)
  }

  @Test
  fun aSavedPasswordChangeRecordsThePreviousPasswordOnceInTheHistory() {
    val transport = FakeTransport()
    transport.reply(200, Wire.itemRecordToJson(itemRecord(revision = 6)).toString())
    val vault = vaultWith(transport) { changedAtMs }
    vault.unlockWith(VaultKey(itemKey))
    val previous = LoginContent(common = Common(title = "Example"), password = "old")
    val read = DecryptedItem(itemId, vaultId, 5, null, TestSupport.NOW, TestSupport.NOW, previous)

    vault.updateItem(read, previous.copy(password = "new", passwordHistory = listOf(PasswordHistoryEntry("older", TestSupport.NOW))))

    val saved = sentLogin(transport)
    assertEquals(listOf("old", "older"), saved.passwordHistory.map { it.password })
    assertEquals(Time.iso(changedAtMs), saved.passwordHistory.first().changedAt)
  }

  @Test
  fun aSaveWithTheSamePasswordRecordsNoHistory() {
    val transport = FakeTransport()
    transport.reply(200, Wire.itemRecordToJson(itemRecord(revision = 6)).toString())
    val vault = vaultWith(transport) { changedAtMs }
    vault.unlockWith(VaultKey(itemKey))
    val previous = LoginContent(common = Common(title = "Example"), password = "old")
    val read = DecryptedItem(itemId, vaultId, 5, null, TestSupport.NOW, TestSupport.NOW, previous)

    vault.updateItem(read, previous.copy(common = previous.common.copy(title = "Renamed")))

    assertEquals(emptyList<PasswordHistoryEntry>(), sentLogin(transport).passwordHistory)
  }

  @Test
  fun thePasswordHistoryKeepsTheTenNewestWhenThePasswordChanges() {
    val transport = FakeTransport()
    transport.reply(200, Wire.itemRecordToJson(itemRecord(revision = 6)).toString())
    val vault = vaultWith(transport) { changedAtMs }
    vault.unlockWith(VaultKey(itemKey))
    val previous = LoginContent(common = Common(title = "Example"), password = "old")
    val read = DecryptedItem(itemId, vaultId, 5, null, TestSupport.NOW, TestSupport.NOW, previous)
    val full = List(10) { PasswordHistoryEntry("p$it", TestSupport.NOW) }

    vault.updateItem(read, previous.copy(password = "new", passwordHistory = full))

    val history = sentLogin(transport).passwordHistory.map { it.password }
    assertEquals(listOf("old") + (0 until 9).map { "p$it" }, history)
  }

  @Test
  fun aResetRecoveryKeyUnlocksTheVaultAndTheOldOneNoLongerDoes() {
    val transport = FakeTransport()
    transport.reply(200, Wire.vaultKeyRecordToJson(canonicalRecord().copy(revision = 1)).toString())
    val vault = vaultWith(transport)
    vault.unlock(canonicalRecord(), wrap.getString("password"))
    val newRecoveryKey = vault.resetRecoveryKey(canonicalRecord())

    val sent = JSONObject(transport.requests.single().body!!)
    val rewritten = VaultKeyRecord(
      kdf = Wire.kdfFromJson(sent.getJSONObject("kdf")),
      salt = sent.getString("salt"),
      byPassword = sent.getString("byPassword"),
      byRecovery = sent.getString("byRecovery"),
      revision = 1,
      createdAt = TestSupport.NOW,
      updatedAt = TestSupport.NOW,
    )
    val reopened = vaultWith(FakeTransport())
    reopened.unlockWithRecoveryKey(rewritten, newRecoveryKey)
    assertEquals(wrap.getString("vaultKeyHex"), vaultKeyHex(reopened))
    assertThrows(WrongRecoveryKeyException::class.java) {
      vaultWith(FakeTransport()).unlockWithRecoveryKey(rewritten, wrap.getString("recoveryKey"))
    }
  }

  /** The login the vault sent last, decrypted with the item's key. */
  private fun sentLogin(transport: FakeTransport): LoginContent {
    val sent = JSONObject(transport.requests.last().body!!)
    val plain = Blob.open(itemKey, sent.getString("content"), Aad.item(itemId))
    return ItemCodec.decode(String(plain, Charsets.UTF_8)) as LoginContent
  }

  private fun vaultKeyHex(vault: PassVault): String = vault.withKey { key -> TestSupport.toHex(key.copyBytes()) }

  @Test
  fun theKeyIsForgottenAfterTheTimeAwayOrWithAClockSetBack() {
    var now = 1_000_000L
    val vault = vaultWith(FakeTransport()) { now }
    vault.lockAfterMillis = 60_000
    vault.unlock(canonicalRecord(), wrap.getString("password"))
    now += 59_999
    assertTrue(vault.state is VaultState.Unlocked)
    vault.touch()
    now += 60_000
    assertNull(vault.idleMillis())
    assertThrows(LockedException::class.java) { vault.decryptItems(listOf(itemRecord())) }

    vault.unlock(canonicalRecord(), wrap.getString("password"))
    now -= 1
    assertTrue(vault.lockIfDue())
    assertEquals(VaultState.Locked, vault.state)
  }
}
