package net.ismou.pass.vault.api

import net.ismou.pass.vault.MalformedException
import net.ismou.pass.vault.crypto.Blob
import net.ismou.pass.vault.crypto.Kdf
import net.ismou.pass.vault.model.Fields
import org.json.JSONException
import org.json.JSONObject

/*
 * The DTOs of the Pass API (`pass/contracts/src/pass-api.ts`) and the device's own PIN record. The
 * server keeps what the clients encrypted: these hold the encrypted strings as they are.
 */

data class VaultKeyInput(val kdf: Kdf, val salt: String, val byPassword: String, val byRecovery: String)

/** A new master password or recovery key: writes the revision it read (`revision`). */
data class VaultKeyUpdate(
  val revision: Int,
  val kdf: Kdf,
  val salt: String,
  val byPassword: String,
  val byRecovery: String,
)

data class VaultKeyRecord(
  val kdf: Kdf,
  val salt: String,
  val byPassword: String,
  val byRecovery: String,
  val revision: Int,
  val createdAt: String,
  val updatedAt: String,
)

data class VaultRecord(
  val id: String,
  val content: String,
  val revision: Int,
  val createdAt: String,
  val updatedAt: String,
)

data class ItemRevision(val id: String, val revision: Int)

/** One item of a batch: what changes, from the revision read. */
data class ItemBatchUpdate(val id: String, val update: ItemUpdate)

data class ItemRecord(
  val id: String,
  val vaultId: String,
  val content: String,
  val revision: Int,
  val trashedAt: String?,
  val createdAt: String,
  val updatedAt: String,
)

data class ItemInput(val id: String, val vaultId: String, val content: String)

/** What changes: its content, its vault, whether it is in the trash. Each left out stays. */
data class ItemUpdate(
  val revision: Int,
  val content: String? = null,
  val vaultId: String? = null,
  val trashed: Boolean? = null,
)

/** The account's settings; `content` is null before any was saved. */
data class SettingsRecord(val content: String?, val revision: Int)

data class UnlockKeySecret(val id: String, val secret: String)

/** A device's PIN, as the device keeps it: the vault key wrapped with the PIN and the server's secret. */
data class PinUnlock(val unlockKeyId: String, val salt: String, val kdf: Kdf, val wrapped: String)

/** The JSON of the records, as the server sends and takes them, and as the local cache keeps them. */
object Wire {
  private const val REVISION_MAX = Int.MAX_VALUE

  fun kdfToJson(kdf: Kdf): JSONObject = JSONObject()
    .put("algorithm", kdf.algorithm)
    .put("memoryKiB", kdf.memoryKiB)
    .put("iterations", kdf.iterations)
    .put("parallelism", kdf.parallelism)

  /** Reads a KDF as `KdfSchema` does: ranges checked here, the weakness policy checked by the crypto. */
  fun kdfFromJson(o: JSONObject): Kdf {
    val algorithm = Fields.present(o, "algorithm", 16)
    if (algorithm != "argon2id") throw MalformedException("kdf")
    return Kdf(
      algorithm = algorithm,
      memoryKiB = Fields.int(o, "memoryKiB", 1, 4 * 1024 * 1024),
      iterations = Fields.int(o, "iterations", 1, 100),
      parallelism = Fields.int(o, "parallelism", 1, 16),
    )
  }

  fun vaultKeyInputToJson(input: VaultKeyInput): JSONObject = JSONObject()
    .put("kdf", kdfToJson(input.kdf))
    .put("salt", input.salt)
    .put("byPassword", input.byPassword)
    .put("byRecovery", input.byRecovery)

  fun vaultKeyUpdateToJson(update: VaultKeyUpdate): JSONObject = vaultKeyInputToJson(
    VaultKeyInput(update.kdf, update.salt, update.byPassword, update.byRecovery),
  ).put("revision", update.revision)

  fun vaultKeyRecordToJson(record: VaultKeyRecord): JSONObject = JSONObject()
    .put("kdf", kdfToJson(record.kdf))
    .put("salt", record.salt)
    .put("byPassword", record.byPassword)
    .put("byRecovery", record.byRecovery)
    .put("revision", record.revision)
    .put("createdAt", record.createdAt)
    .put("updatedAt", record.updatedAt)

  fun vaultKeyRecordFromJson(o: JSONObject): VaultKeyRecord = VaultKeyRecord(
    kdf = kdfFromJson(Fields.objectValue(o, "kdf")),
    salt = salt(o, "salt"),
    byPassword = encrypted(o, "byPassword"),
    byRecovery = encrypted(o, "byRecovery"),
    revision = revision(o),
    createdAt = Fields.datetime(o, "createdAt"),
    updatedAt = Fields.datetime(o, "updatedAt"),
  )

  fun vaultRecordToJson(record: VaultRecord): JSONObject = JSONObject()
    .put("id", record.id)
    .put("content", record.content)
    .put("revision", record.revision)
    .put("createdAt", record.createdAt)
    .put("updatedAt", record.updatedAt)

  fun vaultRecordFromJson(o: JSONObject): VaultRecord = VaultRecord(
    id = Fields.present(o, "id", 64),
    content = encrypted(o, "content"),
    revision = revision(o),
    createdAt = Fields.datetime(o, "createdAt"),
    updatedAt = Fields.datetime(o, "updatedAt"),
  )

  fun itemRecordToJson(record: ItemRecord): JSONObject = JSONObject()
    .put("id", record.id)
    .put("vaultId", record.vaultId)
    .put("content", record.content)
    .put("revision", record.revision)
    .put("trashedAt", record.trashedAt ?: JSONObject.NULL)
    .put("createdAt", record.createdAt)
    .put("updatedAt", record.updatedAt)

  fun itemRecordFromJson(o: JSONObject): ItemRecord = ItemRecord(
    id = Fields.present(o, "id", 64),
    vaultId = Fields.present(o, "vaultId", 64),
    content = encrypted(o, "content"),
    revision = revision(o),
    trashedAt = if (o.isNull("trashedAt")) null else Fields.datetime(o, "trashedAt"),
    createdAt = Fields.datetime(o, "createdAt"),
    updatedAt = Fields.datetime(o, "updatedAt"),
  )

  fun itemRevisionToJson(item: ItemRevision): JSONObject = JSONObject().put("id", item.id).put("revision", item.revision)

  fun itemRevisionFromJson(o: JSONObject): ItemRevision = ItemRevision(Fields.present(o, "id", 64), revision(o))

  fun itemUpdateToJson(update: ItemUpdate): JSONObject {
    val body = JSONObject().put("revision", update.revision)
    update.content?.let { body.put("content", it) }
    update.vaultId?.let { body.put("vaultId", it) }
    update.trashed?.let { body.put("trashed", it) }
    return body
  }

  fun settingsToJson(record: SettingsRecord): JSONObject = JSONObject()
    .put("content", record.content ?: JSONObject.NULL)
    .put("revision", record.revision)

  fun settingsFromJson(o: JSONObject): SettingsRecord = SettingsRecord(
    content = if (o.isNull("content")) null else encrypted(o, "content"),
    revision = revision(o),
  )

  fun pinUnlockToJson(pin: PinUnlock): JSONObject = JSONObject()
    .put("unlockKeyId", pin.unlockKeyId)
    .put("salt", pin.salt)
    .put("kdf", kdfToJson(pin.kdf))
    .put("wrapped", pin.wrapped)

  fun pinUnlockFromJson(o: JSONObject): PinUnlock = PinUnlock(
    unlockKeyId = Fields.present(o, "unlockKeyId", 64),
    salt = salt(o, "salt"),
    kdf = kdfFromJson(Fields.objectValue(o, "kdf")),
    wrapped = encrypted(o, "wrapped"),
  )

  fun unlockKeySecretFromJson(o: JSONObject): UnlockKeySecret = UnlockKeySecret(
    id = Fields.present(o, "id", 64),
    secret = Fields.present(o, "secret", 64),
  )

  /** Parses a JSON text, or [MalformedException] (never a JSON parser's own message). */
  fun parse(text: String): JSONObject = try {
    JSONObject(text)
  } catch (error: JSONException) {
    throw MalformedException("response")
  }

  private fun revision(o: JSONObject): Int = Fields.int(o, "revision", 0, REVISION_MAX)

  private fun encrypted(o: JSONObject, key: String): String {
    val value = Fields.present(o, key, Blob.MAX_LENGTH)
    if (!Blob.isShape(value)) throw MalformedException(key)
    return value
  }

  /** A base64url salt of 16 random bytes: 22 characters. */
  private fun salt(o: JSONObject, key: String): String {
    val value = Fields.present(o, key, 22)
    if (value.length != 22) throw MalformedException(key)
    return value
  }
}
