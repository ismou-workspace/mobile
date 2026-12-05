package net.ismou.drive.provider

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.DocumentsContract
import android.provider.OpenableColumns
import net.ismou.core.CoreException
import net.ismou.core.SignInRequiredException
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** The drive, to the Drive app's screens (`src/index.ts`): the same items Android's storage shows. */
class IsmouDriveModule : Module() {
  private val context: Context
    get() = appContext.reactContext?.applicationContext ?: throw CodedException("NO_CONTEXT", "No Android context.", null)

  private val repository get() = DriveRepository.of(context)

  private val authority get() = DriveDocumentsProvider.authorityOf(context.packageName)

  override fun definition() =
    ModuleDefinition {
      Name("IsmouDrive")

      AsyncFunction("list") Coroutine { folderId: String? ->
        coded { repository.list(folderId).map(DriveItem::toMap) }
      }

      AsyncFunction("search") Coroutine { query: String ->
        coded { repository.search(query).map(DriveItem::toMap) }
      }

      AsyncFunction("createFolder") Coroutine { parentId: String?, name: String ->
        coded { repository.createFolder(parentId, name).also { changed(parentId) }.toMap() }
      }

      AsyncFunction("upload") Coroutine { parentId: String?, uri: String, name: String?, mimeType: String? ->
        coded {
          val source = Uri.parse(uri)
          val resolver = context.contentResolver
          var fileName = name
          var size = -1L
          resolver.query(source, arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE), null, null, null)?.use {
            if (it.moveToFirst()) {
              if (fileName == null && !it.isNull(0)) fileName = it.getString(0)
              if (!it.isNull(1)) size = it.getLong(1)
            }
          }
          val type = mimeType ?: resolver.getType(source)
          val item =
            repository.upload(parentId, fileName ?: source.lastPathSegment ?: "file", type, size) {
              resolver.openInputStream(source) ?: throw CodedException("NO_FILE", "The file can't be read.", null)
            }
          changed(parentId)
          item.toMap()
        }
      }

      AsyncFunction("rename") Coroutine { id: String, name: String ->
        coded { repository.rename(id, name).also { changed(repository.parentOf(id)) }.toMap() }
      }

      AsyncFunction("trash") Coroutine { id: String ->
        coded {
          val parent = repository.parentOf(id)
          repository.trash(id)
          changed(parent)
        }
      }

      /** Shows the file in the app the person picks: it reads it through the documents provider. */
      AsyncFunction("open") Coroutine { id: String ->
        val item = coded { repository.item(id) }
        start(Intent(Intent.ACTION_VIEW).setDataAndType(documentUri(id), item.mimeType))
      }

      AsyncFunction("share") Coroutine { id: String ->
        val item = coded { repository.item(id) }
        val send =
          Intent(Intent.ACTION_SEND)
            .setType(item.mimeType)
            .putExtra(Intent.EXTRA_STREAM, documentUri(id))
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        start(Intent.createChooser(send, item.name))
      }

      /** The account changed: Android's storage shows the drive, or no longer. */
      AsyncFunction("refreshRoots") {
        context.contentResolver.notifyChange(DocumentsContract.buildRootsUri(authority), null)
      }
    }

  private fun documentUri(id: String) = DocumentsContract.buildDocumentUri(authority, id)

  private fun start(intent: Intent) {
    intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
    try {
      (appContext.currentActivity ?: context).startActivity(intent)
    } catch (missing: ActivityNotFoundException) {
      throw CodedException("NO_APP", "No app opens this file.", missing)
    }
  }

  private fun changed(folderId: String?) {
    context.contentResolver.notifyChange(
      DocumentsContract.buildChildDocumentsUri(authority, folderId ?: DriveRepository.ROOT),
      null,
    )
  }

  /** Failures as codes the screens tell apart. */
  private suspend fun <T> coded(block: suspend () -> T): T =
    withContext(Dispatchers.IO) {
      try {
        block()
      } catch (signedOut: SignedOutException) {
        throw CodedException("SIGNED_OUT", signedOut.message, signedOut)
      } catch (required: SignInRequiredException) {
        throw CodedException("SIGN_IN_REQUIRED", required.message, required)
      } catch (refused: CoreException) {
        throw CodedException("CORE_${refused.status}", refused.message, refused)
      } catch (coded: CodedException) {
        throw coded
      } catch (failure: Exception) {
        throw CodedException("NETWORK", failure.message, failure)
      }
    }
}
