package net.ismou.pass.vault.api

import net.ismou.pass.vault.PassApiException
import net.ismou.pass.vault.match.SiteIconHost
import net.ismou.pass.vault.PassUnreachableException
import net.ismou.pass.vault.RevisionConflictException
import net.ismou.pass.vault.UnauthorizedException
import net.ismou.pass.vault.WrongPinException
import net.ismou.pass.vault.crypto.PinRegistration
import net.ismou.pass.vault.crypto.PinServer
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

/** One request's answer: the status and the body text (never logged: it can hold encrypted records). */
data class PassReply(val status: Int, val body: String)

/** One request's answer when it is bytes (a site's icon): the status and the body, read whole. */
class BinaryReply(val status: Int, val body: ByteArray)

/**
 * Sends a request to Pass. The implementation is the only thing that touches the network: tests use
 * a fake. [bearer] is the Pass session's token, already chosen by [PassApi].
 */
interface PassTransport {
  @Throws(PassUnreachableException::class)
  fun send(method: String, path: String, bearer: String, body: String?): PassReply

  /** A request whose answer is bytes, read whole (a site's icon). The HTTP transport does it; a fake may not need to. */
  @Throws(PassUnreachableException::class)
  fun sendBinary(method: String, path: String, bearer: String): BinaryReply =
    throw UnsupportedOperationException("Binary answers are not supported by this transport.")
}

/**
 * The Pass API (`PASS_API_PATHS` in pass/contracts/src/pass-api.ts) over [PassTransport].
 *
 * [bearer] returns the Pass session's token. Called with `renew = true` after a 401, it must renew
 * the session (or throw); the request is then sent once more, and a second 401 is [UnauthorizedException].
 *
 * Writes name the revision they read: a stale one is [RevisionConflictException] (409), to read again.
 * Blocking calls: run them off the main thread.
 */
class PassApi(private val transport: PassTransport, private val bearer: (renew: Boolean) -> String) {

  fun getVaultKey(): VaultKeyRecord? {
    val reply = call("GET", VAULT_KEY)
    if (reply.status == 404) return null
    expect(reply, 200)
    return Wire.vaultKeyRecordFromJson(Wire.parse(reply.body))
  }

  /** Sets the vault up: 201, or 409 when it is set up already. */
  fun createVaultKey(input: VaultKeyInput): VaultKeyRecord {
    val reply = call("POST", VAULT_KEY, Wire.vaultKeyInputToJson(input))
    if (reply.status == 409) throw PassApiException(409, "The vault is set up already.")
    expect(reply, 201)
    return Wire.vaultKeyRecordFromJson(Wire.parse(reply.body))
  }

  /** A new master password or recovery key: 409 when the revision read is no longer the stored one. */
  fun updateVaultKey(update: VaultKeyUpdate): VaultKeyRecord {
    val reply = call("PUT", VAULT_KEY, Wire.vaultKeyUpdateToJson(update))
    if (reply.status == 409) throw RevisionConflictException()
    expect(reply, 200)
    return Wire.vaultKeyRecordFromJson(Wire.parse(reply.body))
  }

  /** Deletes the whole vault (keys, vaults, items, settings, PINs), to start over. */
  fun resetVault() = expect(call("DELETE", VAULT_KEY), 204)

  fun listVaults(): List<VaultRecord> {
    val reply = call("GET", VAULTS)
    expect(reply, 200)
    return array(reply).map { Wire.vaultRecordFromJson(it) }
  }

  fun createVault(id: String, content: String): VaultRecord {
    val reply = call("POST", VAULTS, JSONObject().put("id", id).put("content", content))
    if (reply.status == 409) throw PassApiException(409, "A vault with this id exists, or the vaults are full.")
    expect(reply, 201)
    return Wire.vaultRecordFromJson(Wire.parse(reply.body))
  }

  fun updateVault(vaultId: String, content: String, revision: Int): VaultRecord {
    val reply = call(
      "PUT",
      vault(vaultId),
      JSONObject().put("content", content).put("revision", revision),
    )
    if (reply.status == 409) throw RevisionConflictException()
    expect(reply, 200)
    return Wire.vaultRecordFromJson(Wire.parse(reply.body))
  }

  /** Deletes a vault: its items go to the trash, and are named in the answer (`VaultDeletion`). */
  fun deleteVault(vaultId: String): List<ItemRevision> {
    val reply = call("DELETE", vault(vaultId))
    if (reply.status == 409) throw PassApiException(409, "The last vault stays.")
    expect(reply, 200)
    val items = Wire.parse(reply.body).optJSONArray("items") ?: throw net.ismou.pass.vault.MalformedException("response")
    return (0 until items.length()).map { Wire.itemRevisionFromJson(items.getJSONObject(it)) }
  }

  /** Undoes [deleteVault]: the vault under its former id, and its [items] out of the trash. */
  fun restoreVault(vaultId: String, content: String, items: List<ItemRevision>): VaultRecord {
    val body = JSONObject()
      .put("content", content)
      .put("items", JSONArray(items.map { Wire.itemRevisionToJson(it) }))
    val reply = call("POST", "${vault(vaultId)}/restoration", body)
    if (reply.status == 409) throw PassApiException(409, "A vault with this id exists, or the vaults are full.")
    expect(reply, 201)
    return Wire.vaultRecordFromJson(Wire.parse(reply.body))
  }

  /** Every item of the account, the trash included. */
  fun listItems(): List<ItemRecord> {
    val reply = call("GET", ITEMS)
    expect(reply, 200)
    return array(reply).map { Wire.itemRecordFromJson(it) }
  }

  fun createItem(input: ItemInput): ItemRecord {
    val reply = call(
      "POST",
      ITEMS,
      JSONObject().put("id", input.id).put("vaultId", input.vaultId).put("content", input.content),
    )
    if (reply.status == 409) throw PassApiException(409, "An item with this id exists.")
    expect(reply, 201)
    return Wire.itemRecordFromJson(Wire.parse(reply.body))
  }

  fun updateItem(itemId: String, update: ItemUpdate): ItemRecord {
    val reply = call("PUT", item(itemId), Wire.itemUpdateToJson(update))
    if (reply.status == 409) throw RevisionConflictException()
    expect(reply, 200)
    return Wire.itemRecordFromJson(Wire.parse(reply.body))
  }

  /** Changes many items at once, all of them or none: at most [BATCH_MAX]. */
  fun updateItems(updates: List<ItemBatchUpdate>): List<ItemRecord> {
    val items = updates.map { Wire.itemUpdateToJson(it.update).put("id", checkId(it.id)) }
    val reply = call("POST", ITEMS_BATCH, JSONObject().put("items", JSONArray(items)))
    if (reply.status == 409) throw RevisionConflictException()
    expect(reply, 200)
    return array(reply).map { Wire.itemRecordFromJson(it) }
  }

  /** Deletes many items for good, each from the revision read, all of them or none: at most [DELETION_MAX]. */
  fun deleteItems(items: List<ItemRevision>) {
    val body = JSONObject().put("items", JSONArray(items.map { Wire.itemRevisionToJson(it) }))
    val reply = call("POST", ITEMS_DELETION, body)
    if (reply.status == 409) throw RevisionConflictException()
    expect(reply, 204)
  }

  /** Deletes an item for good. */
  fun deleteItem(itemId: String) = expect(call("DELETE", item(itemId)), 204)

  /** Deletes every item of the trash, for good. */
  fun emptyTrash() = expect(call("DELETE", TRASH), 204)

  fun getSettings(): SettingsRecord {
    val reply = call("GET", SETTINGS)
    expect(reply, 200)
    return Wire.settingsFromJson(Wire.parse(reply.body))
  }

  fun saveSettings(content: String, revision: Int): SettingsRecord {
    val reply = call("PUT", SETTINGS, JSONObject().put("content", content).put("revision", revision))
    if (reply.status == 409) throw RevisionConflictException()
    expect(reply, 200)
    return Wire.settingsFromJson(Wire.parse(reply.body))
  }

  /** A device sets a PIN up: the server keeps the verifier and gives back the secret. */
  fun createUnlockKey(verifier: String): UnlockKeySecret {
    val reply = call("POST", UNLOCK_KEYS, JSONObject().put("verifier", verifier))
    expect(reply, 201)
    return Wire.unlockKeySecretFromJson(Wire.parse(reply.body))
  }

  /** The PIN's secret for a right verifier; 403 when the PIN is wrong, 404 once it was forgotten. */
  fun unlockKeySecret(unlockKeyId: String, verifier: String): UnlockKeySecret {
    val reply = call("POST", unlockKeySecretPath(unlockKeyId), JSONObject().put("verifier", verifier))
    when (reply.status) {
      403 -> throw WrongPinException(forgotten = false)
      404 -> throw WrongPinException(forgotten = true)
    }
    if (reply.status != 200 && reply.status != 201) throw PassApiException(reply.status, "Pass answered ${reply.status}.")
    return Wire.unlockKeySecretFromJson(Wire.parse(reply.body))
  }

  /** Forgets one device's PIN. */
  fun deleteUnlockKey(unlockKeyId: String) = expect(call("DELETE", unlockKey(unlockKeyId)), 204)

  /** Forgets every device's PIN. */
  fun deleteAllUnlockKeys() = expect(call("DELETE", UNLOCK_KEYS), 204)

  private fun call(method: String, path: String, body: JSONObject? = null): PassReply {
    val text = body?.toString()
    var reply = transport.send(method, path, bearer(false), text)
    if (reply.status == 401) reply = transport.send(method, path, bearer(true), text)
    if (reply.status == 401) throw UnauthorizedException()
    return reply
  }

  /**
   * The icon the server holds for [host] (`GET /api/site-icons/:host`): a 404 when the site has none. Only a
   * public host name is asked for (see [SiteIconHost]); the answer is bytes, not text.
   */
  fun siteIcon(host: String): BinaryReply {
    require(SiteIconHost.isSiteIconHost(host)) { "Not a public host name." }
    val path = "$SITE_ICONS/$host"
    var reply = transport.sendBinary("GET", path, bearer(false))
    if (reply.status == 401) reply = transport.sendBinary("GET", path, bearer(true))
    if (reply.status == 401) throw UnauthorizedException()
    return reply
  }

  private fun expect(reply: PassReply, status: Int) {
    if (reply.status != status) throw PassApiException(reply.status, "Pass answered ${reply.status}.")
  }

  private fun array(reply: PassReply): List<JSONObject> {
    val json = try {
      JSONArray(reply.body)
    } catch (error: org.json.JSONException) {
      throw net.ismou.pass.vault.MalformedException("response")
    }
    return (0 until json.length()).map { json.getJSONObject(it) }
  }

  /** Ids are UUIDs (the server checks them too): they go into a path, so they are checked here. */
  private fun checkId(id: String): String {
    require(UUID.matches(id)) { "Not a record id." }
    return id
  }

  private fun vault(id: String) = "/api/vaults/${checkId(id)}"
  private fun item(id: String) = "/api/items/${checkId(id)}"
  private fun unlockKey(id: String) = "/api/unlock-keys/${checkId(id)}"
  private fun unlockKeySecretPath(id: String) = "/api/unlock-keys/${checkId(id)}/secret"

  /** The PIN's server side, for [net.ismou.pass.vault.crypto.Pin]. */
  fun pinServer(): PinServer = object : PinServer {
    override fun register(verifier: String): PinRegistration {
      val created = createUnlockKey(verifier)
      return PinRegistration(created.id, created.secret)
    }

    override fun secret(unlockKeyId: String, verifier: String): String =
      unlockKeySecret(unlockKeyId, verifier).secret
  }

  companion object {
    const val VAULT_KEY = "/api/vault-key"
    const val VAULTS = "/api/vaults"
    const val ITEMS = "/api/items"
    const val ITEMS_BATCH = "/api/items/batch"
    const val ITEMS_DELETION = "/api/items/deletion"
    /** `ITEM_BATCH_MAX` and `IMPORT_MAX` of the contracts. */
    const val BATCH_MAX = 500
    const val DELETION_MAX = 5_000
    const val TRASH = "/api/trash"
    const val SETTINGS = "/api/settings"
    const val UNLOCK_KEYS = "/api/unlock-keys"
    const val SITE_ICONS = "/api/site-icons"
    private val UUID = Regex("^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")
  }
}

/**
 * The transport over `HttpURLConnection` (no extra dependency). Only `https://` (or a local
 * `http://` address, for developers) is spoken: the bearer token never travels in clear.
 */
class HttpUrlConnectionTransport(
  baseUrl: String,
  private val connectTimeoutMs: Int = 15_000,
  private val readTimeoutMs: Int = 30_000,
) : PassTransport {
  private val base = baseUrl.trimEnd('/')

  init {
    require(
      base.startsWith("https://") ||
        base.startsWith("http://localhost") ||
        base.startsWith("http://127.0.0.1"),
    ) { "Pass is reached over HTTPS." }
  }

  override fun send(method: String, path: String, bearer: String, body: String?): PassReply {
    val (status, bytes) = exchange(method, path, bearer, body)
    return PassReply(status, bytes.toString(Charsets.UTF_8))
  }

  override fun sendBinary(method: String, path: String, bearer: String): BinaryReply {
    val (status, bytes) = exchange(method, path, bearer, null)
    return BinaryReply(status, bytes)
  }

  private fun exchange(method: String, path: String, bearer: String, body: String?): Pair<Int, ByteArray> {
    val connection = try {
      URL(base + path).openConnection() as HttpURLConnection
    } catch (error: IOException) {
      throw PassUnreachableException(error)
    }
    try {
      connection.requestMethod = method
      connection.connectTimeout = connectTimeoutMs
      connection.readTimeout = readTimeoutMs
      connection.instanceFollowRedirects = false
      connection.setRequestProperty("Accept", "application/json")
      connection.setRequestProperty("Authorization", "Bearer $bearer")
      if (body != null) {
        connection.doOutput = true
        connection.setRequestProperty("Content-Type", "application/json")
        connection.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
      }
      val status = connection.responseCode
      val stream = if (status >= 400) connection.errorStream else connection.inputStream
      return Pair(status, stream?.use { it.readBytes() } ?: ByteArray(0))
    } catch (error: IOException) {
      throw PassUnreachableException(error)
    } finally {
      connection.disconnect()
    }
  }
}
