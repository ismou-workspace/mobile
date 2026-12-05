package net.ismou.drive.provider

import android.content.Context
import android.webkit.MimeTypeMap
import net.ismou.core.CoreApi
import net.ismou.core.CoreException
import net.ismou.core.Entity
import net.ismou.core.EntityPointer
import net.ismou.core.EntityRef
import net.ismou.core.TokenScope
import net.ismou.core.optStringOrNull
import okhttp3.MediaType
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.MultipartBody
import okhttp3.RequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import okio.BufferedSink
import okio.source
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.io.InputStream
import java.time.OffsetDateTime
import java.util.concurrent.ConcurrentHashMap

/** No Ismou account on the device. */
class SignedOutException : Exception("No Ismou account.")

/** A file or a folder of the drive (`drive.item`), as the device names it. */
data class DriveItem(
  /** `<key>|<via>`: names it to Android (a document id) and to the app's screens. */
  val id: String,
  val ref: EntityRef,
  val via: EntityPointer?,
  val name: String,
  val isFolder: Boolean,
  val contentType: String?,
  val size: Long?,
  val updatedAt: Long?,
  val hasThumbnail: Boolean,
  val canWrite: Boolean,
) {
  val mimeType: String
    get() = contentType ?: mimeTypeOf(name)

  fun toMap(): Map<String, Any?> =
    mapOf(
      "id" to id,
      "name" to name,
      "kind" to if (isFolder) "folder" else "file",
      "contentType" to contentType,
      "size" to size?.toDouble(),
      "updatedAt" to updatedAt?.toDouble(),
      "hasThumbnail" to hasThumbnail,
      "canWrite" to canWrite,
      "shared" to (via != null),
    )

  companion object {
    fun of(entity: Entity): DriveItem {
      val data = entity.data
      return DriveItem(
        id = idOf(entity.ref, entity.via),
        ref = entity.ref,
        via = entity.via,
        name = data.optString("name"),
        isFolder = data.optString("kind") == "folder",
        contentType = data.optStringOrNull("contentType"),
        size = if (data.isNull("size")) null else data.optLong("size"),
        updatedAt = entity.updatedAt?.let { runCatching { OffsetDateTime.parse(it).toInstant().toEpochMilli() }.getOrNull() },
        hasThumbnail = data.optBoolean("hasThumbnail"),
        canWrite = entity.can("write"),
      )
    }

    fun idOf(ref: EntityRef, via: EntityPointer?) = "${ref.key()}|${via ?: ""}"

    fun refOf(id: String): Pair<EntityRef, EntityPointer?> {
      val key = id.substringBefore("|")
      val via = id.substringAfter("|", "").ifEmpty { null }
      val ref = EntityRef.fromKey(TYPE, key) ?: throw IllegalArgumentException("Not a drive item: $id")
      return ref to via?.split(":", limit = 2)?.takeIf { it.size == 2 }?.let { EntityPointer(it[0], it[1]) }
    }

    fun mimeTypeOf(name: String): String =
      name
        .substringAfterLast('.', "")
        .lowercase()
        .let { MimeTypeMap.getSingleton().getMimeTypeFromExtension(it) } ?: "application/octet-stream"

    const val TYPE = "drive.item"
  }
}

/**
 * The drive of the device account, through the core: what the documents provider and the Drive
 * app's screens both use. Blocking where Android calls it (`runBlocking` in the provider).
 */
class DriveRepository(private val context: Context) {
  /** Items met lately, and the folder each was listed in: Android asks one by one after a list. */
  private val items = ConcurrentHashMap<String, DriveItem>()
  private val parents = ConcurrentHashMap<String, String>()

  private fun api(): CoreApi = CoreApi.forDeviceAccount(context, TokenScope.DRIVE) ?: throw SignedOutException()

  /** The items of a folder, or (`null`) the top of the account's drive and what is shared with it. */
  suspend fun list(folderId: String?): List<DriveItem> {
    val params =
      folderId?.let {
        val (ref) = DriveItem.refOf(it)
        mapOf("only" to ref.providerId, "folder" to ref.id)
      } ?: emptyMap()
    return remember(api().list(DriveItem.TYPE, params).entities, folderId ?: ROOT)
  }

  suspend fun search(query: String): List<DriveItem> =
    remember(api().list(DriveItem.TYPE, mapOf("search" to query)).entities, null)

  suspend fun item(id: String): DriveItem {
    items[id]?.let { return it }
    val (ref, via) = DriveItem.refOf(id)
    return DriveItem.of(api().read(ref, via)).also { items[id] = it }
  }

  fun parentOf(id: String): String? = parents[id]

  suspend fun createFolder(parentId: String?, name: String): DriveItem =
    created(parentId) { provider, parent, via ->
      api().create(DriveItem.TYPE, provider, JSONObject().put("name", name), parent, via)
    }

  /** Uploads a file into a folder (or the top of the account's drive); a taken name gets a number. */
  suspend fun upload(parentId: String?, name: String, mimeType: String?, length: Long, open: () -> InputStream): DriveItem =
    created(parentId) { provider, parent, via ->
      api().create(DriveItem.TYPE, provider, multipart(name, mimeType, length, open), parent, via)
    }

  suspend fun rename(id: String, name: String): DriveItem {
    val (ref, via) = DriveItem.refOf(id)
    return DriveItem.of(api().update(ref, JSONObject().put("name", name), via)).also { items[id] = it }
  }

  /** Moves it to the trash, with everything below it. */
  suspend fun trash(id: String) {
    val (ref, via) = DriveItem.refOf(id)
    api().operation(ref, "trash", via) { post(ByteArray(0).toRequestBody(null)) }.use { check(it.code, it.body?.string()) }
    items.remove(id)
  }

  /** The file's bytes, into [target]. */
  suspend fun download(id: String, target: File) {
    val (ref, via) = DriveItem.refOf(id)
    api().operation(ref, "content", via) { get() }.use { response ->
      check(response.code, if (response.isSuccessful) null else response.body?.string())
      target.parentFile?.mkdirs()
      response.body?.byteStream()?.use { input -> target.outputStream().use { input.copyTo(it) } }
        ?: throw IOException("No content.")
    }
  }

  /** A small picture of an image file, into [target]. */
  suspend fun thumbnail(id: String, target: File) {
    val (ref, via) = DriveItem.refOf(id)
    api().operation(ref, "thumbnail", via) { get() }.use { response ->
      check(response.code, if (response.isSuccessful) null else response.body?.string())
      target.parentFile?.mkdirs()
      response.body?.byteStream()?.use { input -> target.outputStream().use { input.copyTo(it) } }
    }
  }

  /** A new version of a file, from [source] (an app saved it). */
  suspend fun replace(id: String, source: File) {
    val item = item(id)
    val body = multipart(item.name, item.mimeType, source.length()) { source.inputStream() }
    api().operation(item.ref, "replace-content", item.via) { put(body) }.use { check(it.code, it.body?.string()) }
    items.remove(id)
  }

  private suspend fun created(
    parentId: String?,
    create: suspend (provider: String, parent: String?, via: EntityPointer?) -> Entity,
  ): DriveItem {
    val parent = parentId?.let { DriveItem.refOf(it) }
    val entity = create(parent?.first?.providerId ?: DRIVE_APP, parent?.first?.let { "${it.ownerId}:${it.id}" }, parent?.second)
    return remember(listOf(entity), parentId ?: ROOT).first()
  }

  private fun remember(entities: List<Entity>, folderId: String?): List<DriveItem> =
    entities
      .map(DriveItem::of)
      .onEach {
        items[it.id] = it
        if (folderId != null) parents[it.id] = folderId
      }.sortedWith(compareBy<DriveItem> { !it.isFolder }.thenBy(String.CASE_INSENSITIVE_ORDER) { it.name })

  private fun multipart(name: String, mimeType: String?, length: Long, open: () -> InputStream): RequestBody {
    val type = (mimeType ?: DriveItem.mimeTypeOf(name)).toMediaTypeOrNull()
    val file =
      object : RequestBody() {
        override fun contentType(): MediaType? = type

        override fun contentLength(): Long = length

        override fun writeTo(sink: BufferedSink) {
          open().source().use { sink.writeAll(it) }
        }
      }
    return MultipartBody.Builder().setType(MultipartBody.FORM).addFormDataPart(FILE_PART, name, file).build()
  }

  private fun check(status: Int, body: String?) {
    if (status in 200..299) return
    val message = runCatching { JSONObject(body.orEmpty()).optString("message") }.getOrNull()
    throw CoreException(status, message?.takeIf { it.isNotBlank() } ?: "The core answered $status.")
  }

  companion object {
    @Volatile private var instance: DriveRepository? = null

    /** One per process: the provider and the app's screens share what they met. */
    fun of(context: Context): DriveRepository =
      instance ?: synchronized(this) { instance ?: DriveRepository(context.applicationContext).also { instance = it } }

    /** The document id of the top of the drive. */
    const val ROOT = "root"

    /** Where the account's own new items go at the top of its drive. */
    private const val DRIVE_APP = "drive"
    private const val FILE_PART = "file"
  }
}
