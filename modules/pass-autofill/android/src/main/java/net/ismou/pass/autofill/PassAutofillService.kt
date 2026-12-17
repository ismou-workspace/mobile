package net.ismou.pass.autofill

import android.os.Build
import android.os.CancellationSignal
import android.service.autofill.AutofillService
import android.service.autofill.FillCallback
import android.service.autofill.FillRequest
import android.service.autofill.SaveCallback
import android.service.autofill.SaveRequest
import android.util.Log
import android.view.inputmethod.InlineSuggestionsRequest
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors

/**
 * Ismou Pass as the device's autofill service: the logins, cards and identities of the page, and the
 * save of what the person typed. Declared in the manifest, with `res/xml/autofill_service.xml`.
 */
class PassAutofillService : AutofillService() {
  private val worker: ExecutorService = Executors.newSingleThreadExecutor()

  override fun onFillRequest(request: FillRequest, cancellationSignal: CancellationSignal, callback: FillCallback) {
    val response = try {
      AutofillResponses.fill(this, request.fillContexts.last().structure, inlineRequestOf(request))
    } catch (error: Exception) {
      // The class only: the page's values must not reach a log.
      Log.w(TAG, "The fill failed: ${error.javaClass.simpleName}")
      callback.onSuccess(null)
      return
    }
    callback.onSuccess(response)
  }

  override fun onSaveRequest(request: SaveRequest, callback: SaveCallback) {
    val structure = request.fillContexts.last().structure
    worker.execute {
      try {
        AutofillResponses.save(this, structure)
        callback.onSuccess()
      } catch (error: Exception) {
        Log.w(TAG, "The save failed: ${error.javaClass.simpleName}")
        callback.onFailure(getString(R.string.pass_save_failed))
      }
    }
  }

  override fun onDestroy() {
    worker.shutdown()
    super.onDestroy()
  }

  /** The keyboard's request for inline suggestions (Android 11 and later); null when it shows none. */
  private fun inlineRequestOf(request: FillRequest): InlineSuggestionsRequest? =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) request.inlineSuggestionsRequest else null

  private companion object {
    const val TAG = "PassAutofill"
  }
}
