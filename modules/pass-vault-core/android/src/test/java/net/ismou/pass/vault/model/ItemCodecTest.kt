package net.ismou.pass.vault.model

import net.ismou.pass.vault.MalformedException
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

class ItemCodecTest {
  private val passkey = """
    {"credentialId":"AAAA","rpId":"example.com","rpName":"Example","userHandle":"dXNlcg",
     "userName":"ismael","userDisplayName":"Ismael","privateKey":"MIIB","algorithm":-7,
     "counter":0,"createdAt":"2026-12-01T00:00:00.000Z","futurePasskeyKey":42}
  """.trimIndent()

  private val login = """
    {"type":"login","title":"Example","note":"line one\nline two","favorite":true,
     "lastUsedAt":"2026-12-01T10:00:00.000Z",
     "fields":[{"id":"abcd1234","kind":"totp","label":"OTP","value":"JBSWY3DPEHPK3PXP","futureFieldKey":true}],
     "username":"ada@example.com","email":"","password":"correct horse","totp":"",
     "urls":["https://example.com","androidapp://net.example.app"],
     "passkeys":[$passkey],
     "passwordHistory":[{"password":"old","changedAt":"2026-11-01T00:00:00.000Z"}],
     "futureTopLevel":{"nested":[1,2,3]}}
  """.trimIndent()

  @Test
  fun readsTheFieldsAndTheirDefaults() {
    val item = ItemCodec.decode("""{"type":"note"}""") as NoteContent
    assertEquals("", item.common.title)
    assertFalse(item.common.favorite)
    assertNull(item.common.lastUsedAt)
    assertTrue(item.common.fields.isEmpty())
  }

  @Test
  fun unknownKeysSurviveADecodeAndAnEncode() {
    val item = ItemCodec.decode(login) as LoginContent
    assertEquals(listOf("https://example.com", "androidapp://net.example.app"), item.urls)
    assertEquals("abcd1234", item.common.fields[0].id)
    assertEquals(CustomFieldKind.TOTP, item.common.fields[0].kind)

    // A change to an owned field only: the unknown keys, at every level, come back as they were read.
    val edited = item.copy(common = item.common.copy(title = "Renamed"))
    val written = JSONObject(ItemCodec.encode(edited))
    assertEquals("Renamed", written.getString("title"))
    assertEquals(3, written.getJSONObject("futureTopLevel").getJSONArray("nested").length())
    assertTrue(written.getJSONArray("fields").getJSONObject(0).getBoolean("futureFieldKey"))
    assertEquals(42, written.getJSONArray("passkeys").getJSONObject(0).getInt("futurePasskeyKey"))
    assertEquals("2026-12-01T10:00:00.000Z", written.getString("lastUsedAt"))
  }

  @Test
  fun aPasskeyAndAHistoryEntryDecodeToTheirFields() {
    val item = ItemCodec.decode(login) as LoginContent
    assertEquals("example.com", item.passkeys[0].rpId)
    assertEquals(-7, item.passkeys[0].algorithm)
    assertEquals("old", item.passwordHistory[0].password)
  }

  @Test
  fun anAbsentLastUsedIsWrittenAsAbsent() {
    val item = ItemCodec.decode("""{"type":"card","number":"4242"}""") as CardContent
    assertEquals("4242", item.number)
    val written = JSONObject(ItemCodec.encode(item))
    assertFalse(written.has("lastUsedAt"))
    assertEquals("card", written.getString("type"))
  }

  @Test
  fun aRecordThatIsNotWhatPassWritesIsMalformed() {
    assertThrows(MalformedException::class.java) { ItemCodec.decode("""{"type":"wallet"}""") }
    assertThrows(MalformedException::class.java) { ItemCodec.decode("""{"title":"no type"}""") }
    assertThrows(MalformedException::class.java) { ItemCodec.decode("""{"type":"note","favorite":"yes"}""") }
    assertThrows(MalformedException::class.java) { ItemCodec.decode("""{"type":"note","title":null}""") }
    assertThrows(MalformedException::class.java) { ItemCodec.decode("""{"type":"note","title":"${"x".repeat(501)}"}""") }
    assertThrows(MalformedException::class.java) { ItemCodec.decode("""{"type":"note","lastUsedAt":"yesterday"}""") }
    assertThrows(MalformedException::class.java) {
      ItemCodec.decode("""{"type":"note","fields":[{"id":"a","kind":"secret"}]}""")
    }
    assertThrows(MalformedException::class.java) { ItemCodec.decode("""{"type":"login","passkeys":[{"rpId":"x"}]}""") }
    assertThrows(MalformedException::class.java) { ItemCodec.decode("not json") }
  }
}
