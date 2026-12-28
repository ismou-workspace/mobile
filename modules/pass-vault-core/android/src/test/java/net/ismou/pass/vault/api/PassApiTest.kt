package net.ismou.pass.vault.api

import net.ismou.pass.vault.PassApiException
import net.ismou.pass.vault.PassUnreachableException
import net.ismou.pass.vault.RevisionConflictException
import net.ismou.pass.vault.UnauthorizedException
import net.ismou.pass.vault.WrongPinException
import net.ismou.pass.vault.TestSupport
import net.ismou.pass.vault.crypto.Kdf
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Test

/** A transport that answers from a queue and records what it was asked. */
class FakeTransport : PassTransport {
  data class Request(val method: String, val path: String, val bearer: String, val body: String?)

  val requests = mutableListOf<Request>()
  private val replies = ArrayDeque<Any>()

  fun reply(status: Int, body: String = "") = replies.addLast(PassReply(status, body))

  fun fail(error: Exception) = replies.addLast(error)

  override fun send(method: String, path: String, bearer: String, body: String?): PassReply {
    requests += Request(method, path, bearer, body)
    return when (val next = replies.removeFirst()) {
      is PassReply -> next
      is Exception -> throw PassUnreachableException(next)
      else -> error("Unexpected reply")
    }
  }
}

class PassApiTest {
  private val id = "4f0eb096-5a02-4d9e-9b77-6e5d4c3a2f55"
  private val itemRecord = ItemRecord(
    id = id,
    vaultId = "1c7b8e63-2d7f-4a6b-8e44-3b2a1d8f9c22",
    content = "v1.AAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAAAAAAAAAA",
    revision = 4,
    trashedAt = null,
    createdAt = TestSupport.NOW,
    updatedAt = TestSupport.NOW,
  )

  private fun api(transport: FakeTransport, bearer: (Boolean) -> String = { renew -> if (renew) "renewed" else "token" }) =
    PassApi(transport, bearer)

  @Test
  fun aStaleRevisionIsAConflictAndTheWriteNamesTheRevisionRead() {
    val transport = FakeTransport()
    transport.reply(409, "It changed elsewhere since it was read: read it again.")
    val error = assertThrows(RevisionConflictException::class.java) {
      api(transport).updateItem(id, ItemUpdate(revision = 3, content = "v1.AAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAAAAAAAAAA"))
    }
    assertEquals("It changed elsewhere since it was read: read it again.", error.message)
    val sent = JSONObject(transport.requests.single().body!!)
    assertEquals(3, sent.getInt("revision"))
    assertEquals("PUT", transport.requests.single().method)
    assertEquals("/api/items/$id", transport.requests.single().path)
  }

  @Test
  fun aWriteAtTheRevisionReadReturnsTheNewOne() {
    val transport = FakeTransport()
    transport.reply(200, Wire.itemRecordToJson(itemRecord.copy(revision = 4)).toString())
    val saved = api(transport).updateItem(id, ItemUpdate(revision = 3, trashed = true))
    assertEquals(4, saved.revision)
    assertEquals(true, JSONObject(transport.requests.single().body!!).getBoolean("trashed"))
  }

  @Test
  fun aRefusedTokenIsRenewedOnceAndThenRetried() {
    val transport = FakeTransport()
    transport.reply(401)
    transport.reply(200, Wire.settingsToJson(SettingsRecord(null, 0)).toString())
    val renewals = mutableListOf<Boolean>()
    val settings = api(transport) { renew -> renewals += renew; if (renew) "renewed" else "token" }.getSettings()
    assertEquals(0, settings.revision)
    assertEquals(listOf("token", "renewed"), transport.requests.map { it.bearer })
    assertEquals(listOf(false, true), renewals)
  }

  @Test
  fun aSecondRefusalIsUnauthorized() {
    val transport = FakeTransport()
    transport.reply(401)
    transport.reply(401)
    assertThrows(UnauthorizedException::class.java) { api(transport).getSettings() }
    assertEquals(2, transport.requests.size)
  }

  @Test
  fun aVaultThatIsNotSetUpIsNullNotAnError() {
    val transport = FakeTransport()
    transport.reply(404)
    assertNull(api(transport).getVaultKey())
  }

  @Test
  fun aWrongPinAndAForgottenPinAreDistinct() {
    val transport = FakeTransport()
    transport.reply(403)
    transport.reply(404)
    val wrong = assertThrows(WrongPinException::class.java) {
      api(transport).unlockKeySecret("5a1fc1a7-6b13-4e0a-8c88-6e5d4c3b2a66", "verifier")
    }
    assertEquals("The PIN is wrong.", wrong.message)
    val forgotten = assertThrows(WrongPinException::class.java) {
      api(transport).unlockKeySecret("5a1fc1a7-6b13-4e0a-8c88-6e5d4c3b2a66", "verifier")
    }
    assertEquals("The PIN was forgotten: unlock with the master password.", forgotten.message)
  }

  @Test
  fun aCreateThatFindsTheIdTakenIsAnApiError() {
    val transport = FakeTransport()
    transport.reply(409, "An item with this id exists.")
    val error = assertThrows(PassApiException::class.java) {
      api(transport).createItem(ItemInput(id, itemRecord.vaultId, itemRecord.content))
    }
    assertEquals(409, error.status)
  }

  @Test
  fun aTransportFailureIsUnreachable() {
    val transport = FakeTransport()
    transport.fail(java.io.IOException("no network"))
    assertThrows(PassUnreachableException::class.java) { api(transport).listItems() }
  }

  @Test
  fun aVaultKeyRoundTripsItsKdfAndRevision() {
    val record = VaultKeyRecord(
      kdf = Kdf.DEFAULT,
      salt = "ABCDEFGHIJKLMNOPQRSTUV",
      byPassword = "v1.AAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAAAAAAAAAA",
      byRecovery = "v1.AAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAAAAAAAAAA",
      revision = 2,
      createdAt = TestSupport.NOW,
      updatedAt = TestSupport.NOW,
    )
    val back = Wire.vaultKeyRecordFromJson(Wire.vaultKeyRecordToJson(record))
    assertEquals(record, back)
  }

  @Test
  fun aPathIdThatIsNotAUuidIsRefused() {
    val transport = FakeTransport()
    assertThrows(IllegalArgumentException::class.java) { api(transport).deleteItem("../../etc") }
    assertEquals(0, transport.requests.size)
  }

  @Test
  fun deletingAVaultAnswersWhatWentToTheTrash() {
    val transport = FakeTransport()
    transport.reply(200, """{"items":[{"id":"$id","revision":5}]}""")
    assertEquals(listOf(ItemRevision(id, 5)), api(transport).deleteVault(itemRecord.vaultId))
    assertEquals("DELETE", transport.requests.single().method)
  }

  @Test
  fun aBatchSendsEveryChangeAndAStaleOneIsAConflict() {
    val transport = FakeTransport()
    transport.reply(409)
    assertThrows(RevisionConflictException::class.java) {
      api(transport).updateItems(listOf(ItemBatchUpdate(id, ItemUpdate(revision = 4, trashed = true))))
    }
    val sent = JSONObject(transport.requests.single().body!!).getJSONArray("items").getJSONObject(0)
    assertEquals(id, sent.getString("id"))
    assertEquals("/api/items/batch", transport.requests.single().path)
  }
}
