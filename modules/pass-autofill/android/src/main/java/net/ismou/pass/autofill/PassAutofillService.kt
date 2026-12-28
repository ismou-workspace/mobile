package net.ismou.pass.autofill

import android.app.assist.AssistStructure
import android.os.Build
import android.os.CancellationSignal
import android.os.Handler
import android.os.Looper
import android.service.autofill.AutofillService
import android.service.autofill.FillCallback
import android.service.autofill.FillRequest
import android.service.autofill.SaveCallback
import android.service.autofill.SaveRequest
import android.util.Log
import android.view.inputmethod.InlineSuggestionsRequest
import android.widget.Toast
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors

/**
 * Ismou Pass as the device's autofill service: the logins, cards and identities of the page, and the
 * save of what the person typed. Declared in the manifest, with `res/xml/autofill_service.xml`.
 */
class PassAutofillService : AutofillService() {
  private val worker: ExecutorService = Executors.newSingleThreadExecutor()
  private val main = Handler(Looper.getMainLooper())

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
        save(structure, callback)
      } catch (error: Exception) {
        Log.w(TAG, "The save failed: ${error.javaClass.simpleName}")
        refuse(callback, R.string.pass_save_failed)
      }
    }
  }

  /**
   * Saves what the person typed. While the vault is locked, it is held in memory and the unlock screen
   * opens: [PassFlowHost] saves it once unlocked. Before Android 9 a save can't open a screen: the person
   * is told it was not saved.
   */
  private fun save(structure: AssistStructure, callback: SaveCallback) {
    if (!PassAccount.ensureInstalled(this)) {
      refuse(callback, R.string.pass_save_failed)
      return
    }
    val login = AutofillResponses.typedLogin(this, structure)
    when {
      login == null -> callback.onSuccess()
      PassHost.isUnlocked() -> saveNow(login, callback)
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.P -> holdForApp(login, callback)
      else -> refuse(callback, R.string.pass_save_locked)
    }
  }

  /** A refused save opens the app, where it can be tried again (from Android 9). */
  private fun saveNow(login: TypedLogin, callback: SaveCallback) {
    try {
      AutofillResponses.save(login)
      callback.onSuccess()
    } catch (error: Exception) {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) throw error
      Log.w(TAG, "The save failed: ${error.javaClass.simpleName}")
      holdForApp(login, callback)
    }
  }

  private fun holdForApp(login: TypedLogin, callback: SaveCallback) {
    val id = PendingSaves.hold(login)
    main.postDelayed({ PendingSaves.take(id) }, PendingSaves.LIFETIME_MS)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) callback.onSuccess(PassIntents.saveSender(this, id))
  }

  /** Tells the person nothing was saved. From Android 10 on, the system no longer shows the message itself. */
  private fun refuse(callback: SaveCallback, message: Int) {
    callback.onFailure(getString(message))
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      main.post { Toast.makeText(applicationContext, message, Toast.LENGTH_LONG).show() }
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
