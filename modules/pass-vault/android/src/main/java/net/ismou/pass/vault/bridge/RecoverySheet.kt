package net.ismou.pass.vault.bridge

import android.app.Activity
import android.content.Intent
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.net.Uri
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException

/**
 * The recovery key handed to the person: as text through the share sheet, or as a one-page PDF written where
 * they choose ("save as"). No copy is kept in the app. The words are the app's: `title`, `note`, `fileName`.
 */
class RecoverySheet {
  private class Pending(
    val key: String,
    val words: Map<String, String>,
    val promise: Promise,
    val failure: (Throwable?) -> CodedException,
  )

  private var pending: Pending? = null

  fun share(
    activity: Activity,
    kind: String,
    key: String,
    words: Map<String, String>,
    promise: Promise,
    failure: (Throwable?) -> CodedException,
  ) {
    try {
      when (kind) {
        "text" -> {
          shareText(activity, key, words)
          promise.resolve(null)
        }
        "pdf" -> {
          pending?.promise?.resolve(null)
          pending = Pending(key, words, promise, failure)
          val intent = Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(PDF)
            .putExtra(Intent.EXTRA_TITLE, words["fileName"])
          @Suppress("DEPRECATION")
          activity.startActivityForResult(intent, REQUEST)
        }
        else -> promise.reject(failure(null))
      }
    } catch (error: Exception) {
      pending = null
      promise.reject(failure(error))
    }
  }

  /** The place chosen for the PDF (or the person backed out, which is not a failure). */
  fun onResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
    if (requestCode != REQUEST) return
    val current = pending ?: return
    pending = null
    val uri: Uri? = if (resultCode == Activity.RESULT_OK) data?.data else null
    if (uri == null) {
      current.promise.resolve(null)
      return
    }
    try {
      write(activity, uri, current)
      current.promise.resolve(null)
    } catch (error: Exception) {
      current.promise.reject(current.failure(error))
    }
  }

  private fun shareText(activity: Activity, key: String, words: Map<String, String>) {
    val text = listOfNotNull(words["title"], key, words["note"]).joinToString("\n\n")
    val send = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text)
    activity.startActivity(Intent.createChooser(send, words["title"]))
  }

  private fun write(activity: Activity, uri: Uri, sheet: Pending) {
    val document = PdfDocument()
    try {
      val page = document.startPage(PdfDocument.PageInfo.Builder(PAGE_WIDTH, PAGE_HEIGHT, 1).create())
      var top = MARGIN.toFloat()
      val blocks = listOf(
        sheet.words["title"].orEmpty() to paint(22f, Typeface.DEFAULT_BOLD),
        sheet.key to paint(16f, Typeface.MONOSPACE),
        sheet.words["note"].orEmpty() to paint(12f, Typeface.DEFAULT),
      )
      for ((text, paint) in blocks) {
        val layout = StaticLayout.Builder.obtain(text, 0, text.length, paint, PAGE_WIDTH - 2 * MARGIN)
          .setAlignment(Layout.Alignment.ALIGN_NORMAL)
          .build()
        page.canvas.save()
        page.canvas.translate(MARGIN.toFloat(), top)
        layout.draw(page.canvas)
        page.canvas.restore()
        top += layout.height + GAP
      }
      document.finishPage(page)
      val stream = activity.contentResolver.openOutputStream(uri) ?: throw IllegalStateException("No file.")
      stream.use { document.writeTo(it) }
    } finally {
      document.close()
    }
  }

  private fun paint(size: Float, face: Typeface) = TextPaint().apply {
    isAntiAlias = true
    textSize = size
    typeface = face
  }

  private companion object {
    const val REQUEST = 4102
    const val PDF = "application/pdf"
    /** A4 in PostScript points. */
    const val PAGE_WIDTH = 595
    const val PAGE_HEIGHT = 842
    const val MARGIN = 56
    const val GAP = 24
  }
}
