package net.ismou.drive.provider

import android.content.res.AssetFileDescriptor
import android.database.Cursor
import android.database.MatrixCursor
import android.graphics.Point
import android.os.Bundle
import android.os.CancellationSignal
import android.os.Handler
import android.os.HandlerThread
import android.os.ParcelFileDescriptor
import android.provider.DocumentsContract
import android.provider.DocumentsContract.Document
import android.provider.DocumentsContract.Root
import android.provider.DocumentsProvider
import android.util.Log
import android.webkit.MimeTypeMap
import net.ismou.core.IsmouAccounts
import kotlinx.coroutines.runBlocking
import java.io.File
import java.io.FileNotFoundException
import java.security.MessageDigest

/**
 * The drive as Android's storage: the Files app, and every app picking or saving a file, reach
 * the account's drive and what is shared with it. Files open from a copy in the cache; one opened
 * for writing goes back to Ismou as a new version when the app closes it.
 */
class DriveDocumentsProvider : DocumentsProvider() {
  private val repository by lazy { DriveRepository.of(context!!) }
  private lateinit var uploads: Handler

  override fun onCreate(): Boolean {
    uploads = Handler(HandlerThread("ismou-drive-uploads").apply { start() }.looper)
    return true
  }

  private val authority get() = authorityOf(context!!.packageName)

  override fun queryRoots(projection: Array<out String>?): Cursor {
    val cursor = MatrixCursor(projection ?: ROOT_COLUMNS)
    val context = context ?: return cursor
    val account = IsmouAccounts.find(context) ?: return cursor
    cursor.newRow().apply {
      add(Root.COLUMN_ROOT_ID, ROOT_ID)
      add(Root.COLUMN_DOCUMENT_ID, DriveRepository.ROOT)
      add(Root.COLUMN_TITLE, context.getString(R.string.ismou_drive_root))
      add(Root.COLUMN_SUMMARY, account.name)
      add(Root.COLUMN_FLAGS, Root.FLAG_SUPPORTS_CREATE or Root.FLAG_SUPPORTS_SEARCH)
      add(Root.COLUMN_ICON, context.applicationInfo.icon)
      add(Root.COLUMN_MIME_TYPES, "*/*")
    }
    return cursor
  }

  override fun queryDocument(documentId: String, projection: Array<out String>?): Cursor {
    val cursor = MatrixCursor(projection ?: DOCUMENT_COLUMNS)
    if (documentId == DriveRepository.ROOT) {
      cursor.newRow().apply {
        add(Document.COLUMN_DOCUMENT_ID, DriveRepository.ROOT)
        add(Document.COLUMN_DISPLAY_NAME, context!!.getString(R.string.ismou_drive_root))
        add(Document.COLUMN_MIME_TYPE, Document.MIME_TYPE_DIR)
        add(Document.COLUMN_FLAGS, Document.FLAG_DIR_SUPPORTS_CREATE)
      }
      return cursor
    }
    val item = loading { repository.item(documentId) } ?: throw FileNotFoundException(documentId)
    add(cursor, item)
    return cursor
  }

  override fun queryChildDocuments(parentDocumentId: String, projection: Array<out String>?, sortOrder: String?): Cursor =
    listing(projection, DocumentsContract.buildChildDocumentsUri(authority, parentDocumentId)) {
      repository.list(parentDocumentId.takeUnless { it == DriveRepository.ROOT })
    }

  override fun querySearchDocuments(rootId: String, query: String, projection: Array<out String>?): Cursor =
    listing(projection, null) { repository.search(query) }

  override fun isChildDocument(parentDocumentId: String, documentId: String): Boolean {
    var current: String? = documentId
    while (current != null) {
      current = repository.parentOf(current)
      if (current == parentDocumentId) return true
    }
    return false
  }

  override fun openDocument(documentId: String, mode: String, signal: CancellationSignal?): ParcelFileDescriptor {
    val file = cacheFileOf(documentId)
    val accessMode = ParcelFileDescriptor.parseMode(mode)
    val writing = mode.contains('w')
    val truncating = mode.contains('t') || mode == "w"
    if (!writing || !truncating) runBlocking { repository.download(documentId, file) }
    if (!writing) return ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)
    return ParcelFileDescriptor.open(file, accessMode, uploads) { error ->
      if (error != null) {
        Log.w(TAG, "$documentId closed with an error; not uploaded", error)
      } else {
        try {
          runBlocking { repository.replace(documentId, file) }
          notifyChanged(documentId)
        } catch (failure: Exception) {
          Log.w(TAG, "Uploading $documentId failed", failure)
        }
      }
    }
  }

  override fun openDocumentThumbnail(documentId: String, sizeHint: Point?, signal: CancellationSignal?): AssetFileDescriptor {
    val file = File(context!!.cacheDir, "drive-thumbnails/${digest(documentId)}")
    if (!file.exists()) runBlocking { repository.thumbnail(documentId, file) }
    val descriptor = ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)
    return AssetFileDescriptor(descriptor, 0, AssetFileDescriptor.UNKNOWN_LENGTH)
  }

  override fun createDocument(parentDocumentId: String, mimeType: String, displayName: String): String {
    val parent = parentDocumentId.takeUnless { it == DriveRepository.ROOT }
    val item =
      runBlocking {
        if (mimeType == Document.MIME_TYPE_DIR) {
          repository.createFolder(parent, displayName)
        } else {
          repository.upload(parent, nameWithExtension(displayName, mimeType), mimeType, 0) { ByteArray(0).inputStream() }
        }
      }
    notifyChildren(parentDocumentId)
    return item.id
  }

  override fun renameDocument(documentId: String, displayName: String): String? {
    runBlocking { repository.rename(documentId, displayName) }
    notifyChanged(documentId)
    return null
  }

  override fun deleteDocument(documentId: String) {
    val parent = repository.parentOf(documentId)
    runBlocking { repository.trash(documentId) }
    parent?.let(::notifyChildren)
  }

  // ---------------------------------------------------------------------------------------

  /** A list Android asked for; a failure shows as the list's error, not a crash of the picker. */
  private fun listing(
    projection: Array<out String>?,
    notificationUri: android.net.Uri?,
    load: suspend () -> List<DriveItem>,
  ): Cursor {
    val cursor = MatrixCursor(projection ?: DOCUMENT_COLUMNS)
    try {
      runBlocking { load() }.forEach { add(cursor, it) }
    } catch (failure: Exception) {
      Log.w(TAG, "Listing failed", failure)
      cursor.extras = Bundle().apply { putString(DocumentsContract.EXTRA_ERROR, failure.message) }
    }
    notificationUri?.let { cursor.setNotificationUri(context!!.contentResolver, it) }
    return cursor
  }

  private fun <T> loading(load: suspend () -> T): T? =
    try {
      runBlocking { load() }
    } catch (failure: Exception) {
      Log.w(TAG, "Loading failed", failure)
      null
    }

  private fun add(cursor: MatrixCursor, item: DriveItem) {
    var flags = 0
    if (item.canWrite) {
      flags = flags or Document.FLAG_SUPPORTS_DELETE or Document.FLAG_SUPPORTS_RENAME
      flags = flags or if (item.isFolder) Document.FLAG_DIR_SUPPORTS_CREATE else Document.FLAG_SUPPORTS_WRITE
    }
    if (item.hasThumbnail) flags = flags or Document.FLAG_SUPPORTS_THUMBNAIL
    cursor.newRow().apply {
      add(Document.COLUMN_DOCUMENT_ID, item.id)
      add(Document.COLUMN_DISPLAY_NAME, item.name)
      add(Document.COLUMN_MIME_TYPE, if (item.isFolder) Document.MIME_TYPE_DIR else item.mimeType)
      add(Document.COLUMN_SIZE, item.size)
      add(Document.COLUMN_LAST_MODIFIED, item.updatedAt)
      add(Document.COLUMN_FLAGS, flags)
    }
  }

  private fun cacheFileOf(documentId: String) = File(context!!.cacheDir, "drive-files/${digest(documentId)}")

  private fun notifyChanged(documentId: String) {
    repository.parentOf(documentId)?.let(::notifyChildren)
  }

  private fun notifyChildren(parentDocumentId: String) {
    context?.contentResolver?.notifyChange(DocumentsContract.buildChildDocumentsUri(authority, parentDocumentId), null)
  }

  companion object {
    private const val TAG = "IsmouDriveProvider"
    private const val ROOT_ID = "ismou"

    fun authorityOf(packageName: String) = "$packageName.documents"

    private val ROOT_COLUMNS =
      arrayOf(
        Root.COLUMN_ROOT_ID,
        Root.COLUMN_DOCUMENT_ID,
        Root.COLUMN_TITLE,
        Root.COLUMN_SUMMARY,
        Root.COLUMN_FLAGS,
        Root.COLUMN_ICON,
        Root.COLUMN_MIME_TYPES,
      )

    private val DOCUMENT_COLUMNS =
      arrayOf(
        Document.COLUMN_DOCUMENT_ID,
        Document.COLUMN_DISPLAY_NAME,
        Document.COLUMN_MIME_TYPE,
        Document.COLUMN_SIZE,
        Document.COLUMN_LAST_MODIFIED,
        Document.COLUMN_FLAGS,
      )

    private fun digest(value: String): String =
      MessageDigest.getInstance("SHA-256").digest(value.toByteArray()).joinToString("") { "%02x".format(it) }

    /** Apps creating "Notes" as `text/plain` mean "Notes.txt". */
    fun nameWithExtension(name: String, mimeType: String): String {
      if (name.contains('.')) return name
      val extension = MimeTypeMap.getSingleton().getExtensionFromMimeType(mimeType) ?: return name
      return "$name.$extension"
    }
  }
}
