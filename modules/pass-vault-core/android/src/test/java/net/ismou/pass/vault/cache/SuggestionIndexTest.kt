package net.ismou.pass.vault.cache

import net.ismou.pass.vault.MalformedException
import net.ismou.pass.vault.model.CardContent
import net.ismou.pass.vault.model.Common
import net.ismou.pass.vault.model.CustomField
import net.ismou.pass.vault.model.CustomFieldKind
import net.ismou.pass.vault.model.DecryptedItem
import net.ismou.pass.vault.model.IdentityContent
import net.ismou.pass.vault.model.ItemType
import net.ismou.pass.vault.model.LoginContent
import net.ismou.pass.vault.model.NoteContent
import net.ismou.pass.vault.model.Passkey
import net.ismou.pass.vault.model.PasswordHistoryEntry
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Assert.assertThrows
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey

/** A JVM double of the index key: held in memory (the Android one is [AndroidIndexKey]). */
internal class MemoryIndexKeys : IndexKeyStore {
  private var current: SecretKey? = null

  override fun key(): SecretKey? = current

  override fun createKey(): SecretKey =
    KeyGenerator.getInstance("AES").apply { init(256) }.generateKey().also { current = it }

  override fun deleteKey() {
    current = null
  }
}

class SuggestionIndexTest {
  @get:Rule
  val folder = TemporaryFolder()

  private lateinit var keys: MemoryIndexKeys
  private lateinit var directory: File
  private lateinit var index: SuggestionIndex

  private val password = "hunter2-SECRET-password"
  private val totp = "JBSWY3DPEHPK3PXP-TOTP-SECRET"
  private val cardNumber = "4111111111111111-CARD-NUMBER"
  private val note = "a note SECRET-NOTE"
  private val oldPassword = "old-password-HISTORY"
  private val customValue = "custom-hidden-VALUE"
  private val privateKey = "cHJpdmF0ZS1rZXktUEtDUzgtU0VDUkVU"
  private val email = "ada-email-only@example.org"

  private val now = "2026-12-01T10:00:00.000Z"

  private fun items(): List<DecryptedItem> = listOf(
    item(
      "l1",
      LoginContent(
        common = Common(
          title = "Example bank",
          note = note,
          fields = listOf(CustomField(id = "f1", kind = CustomFieldKind.HIDDEN, label = "pin", value = customValue)),
        ),
        username = "ada",
        email = email,
        password = password,
        totp = totp,
        urls = listOf("https://example.com", "androidapp://net.example.app"),
        passkeys = listOf(Passkey(credentialId = "cred", rpId = "example.com", privateKey = privateKey, createdAt = now)),
        passwordHistory = listOf(PasswordHistoryEntry(oldPassword, now)),
      ),
    ),
    item("c1", CardContent(common = Common(title = "Visa"), holder = "ADA", number = cardNumber, code = "987", pin = "4321")),
    item("i1", IdentityContent(common = Common(title = "Me"), firstName = "Ada", email = "me@example.org")),
    item("n1", NoteContent(common = Common(title = "Just a note", note = note))),
    item("t1", LoginContent(common = Common(title = "Trashed one"), username = "gone", urls = listOf("https://gone.example"))),
  ).map { if (it.id == "t1") it.copy(trashedAt = now) else it }

  private fun item(id: String, content: net.ismou.pass.vault.model.ItemContent) = DecryptedItem(
    id = id,
    vaultId = "vault",
    revision = 1,
    trashedAt = null,
    createdAt = now,
    updatedAt = now,
    content = content,
  )

  @Before
  fun setUp() {
    keys = MemoryIndexKeys()
    directory = folder.newFolder("pass")
    index = SuggestionIndex(directory, keys)
  }

  @Test
  fun theEntriesHoldOnlyTheIndexedFields() {
    val entry = IndexedItem.of(items()).first { it.id == "l1" }
    assertEquals(IndexedItem("l1", ItemType.LOGIN, "Example bank", "ada", listOf("https://example.com", "androidapp://net.example.app")), entry)
  }

  @Test
  fun everyEncodedItemHasExactlyTheIndexedKeys() {
    val json = JSONObject(SuggestionCodec.encode(IndexedItem.of(items())))
    val entries = json.getJSONArray("items")
    assertEquals(4, entries.length())
    for (i in 0 until entries.length()) {
      assertEquals(setOf("id", "kind", "title", "username", "urls"), entries.getJSONObject(i).keys().asSequence().toSet())
    }
  }

  @Test
  fun noSecretIsEverSerialised() {
    val text = SuggestionCodec.encode(IndexedItem.of(items()))
    for (secret in listOf(password, totp, cardNumber, "987", "4321", note, oldPassword, customValue, privateKey, email, "gone.example")) {
      assertFalse("the index holds $secret", text.contains(secret))
    }
  }

  @Test
  fun trashedItemsAreLeftOut() {
    assertEquals(listOf("l1", "c1", "i1", "n1"), IndexedItem.of(items()).map { it.id })
  }

  @Test
  fun theCodecRoundTrips() {
    val entries = IndexedItem.of(items())
    assertEquals(entries, SuggestionCodec.decode(SuggestionCodec.encode(entries)))
  }

  @Test
  fun aDifferentVersionOrAKindUnknownIsMalformed() {
    assertThrows(MalformedException::class.java) { SuggestionCodec.decode("""{"version":2,"items":[]}""") }
    val unknownKind = """{"version":1,"items":[{"id":"a","kind":"bank","title":"x","username":"","urls":[]}]}"""
    assertThrows(MalformedException::class.java) { SuggestionCodec.decode(unknownKind) }
  }

  @Test
  fun aSealedIndexOpensWithTheSameEntries() {
    val entries = IndexedItem.of(items())
    index.save(entries)
    assertTrue(index.isEnabled)
    assertEquals(entries, index.load())
  }

  @Test
  fun theSealedFileHoldsNoReadableText() {
    index.save(IndexedItem.of(items()))
    val bytes = File(directory, SuggestionIndex.FILE).readBytes()
    val text = String(bytes, Charsets.ISO_8859_1)
    assertFalse(text.contains("Example bank"))
    assertFalse(text.contains(password))
    assertFalse(text.contains("example.com"))
  }

  @Test
  fun aSealedIndexIsNotTheSamePlainTwiceOver() {
    index.save(IndexedItem.of(items()))
    val first = File(directory, SuggestionIndex.FILE).readBytes()
    index.save(IndexedItem.of(items()))
    val second = File(directory, SuggestionIndex.FILE).readBytes()
    assertFalse(first.contentEquals(second))
  }

  @Test
  fun offMeansNothingLoads() {
    assertFalse(index.isEnabled)
    assertNull(index.load())
  }

  @Test
  fun aDamagedFileIsDeletedAndNotLoaded() {
    index.save(IndexedItem.of(items()))
    File(directory, SuggestionIndex.FILE).writeBytes(ByteArray(64) { it.toByte() })
    assertNull(index.load())
    assertFalse(index.isEnabled)
  }

  @Test
  fun aLostKeyDeletesTheIndex() {
    index.save(IndexedItem.of(items()))
    keys.deleteKey()
    assertNull(index.load())
    assertFalse(index.isEnabled)
  }

  @Test
  fun aReplacedKeyDeletesTheIndex() {
    index.save(IndexedItem.of(items()))
    keys.createKey()
    assertNull(index.load())
    assertFalse(index.isEnabled)
  }

  @Test
  fun deletingTurnsItOffAndForgetsTheKey() {
    index.save(IndexedItem.of(items()))
    index.delete()
    assertFalse(index.isEnabled)
    assertNull(keys.key())
  }
}
