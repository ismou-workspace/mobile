package net.ismou.pass.autofill

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.autofill.AutofillManager
import android.widget.Toast
import androidx.credentials.exceptions.CreateCredentialUnknownException
import androidx.credentials.exceptions.GetCredentialUnknownException
import androidx.credentials.provider.BeginGetCredentialRequest
import androidx.credentials.provider.PendingIntentHandler
import androidx.credentials.provider.ProviderCreateCredentialRequest
import androidx.credentials.provider.ProviderGetCredentialRequest
import net.ismou.pass.vault.model.DecryptedItem
import net.ismou.pass.vault.model.LoginContent
import java.lang.ref.WeakReference
import java.util.concurrent.Executors

/**
 * The Pass app's side of the flows, for its main activity. [onIntent] starts the flow an intent asks
 * for; when the person answers, the handoff runs here (the link is written, the result is set, the
 * activity finishes). The app's screens only call [PassFlows.complete].
 *
 * Writes and decryption run on one background thread; the activity is finished on the main thread.
 */
object PassFlowHost {
  private const val TAG = "PassFlowHost"

  private val worker = Executors.newSingleThreadExecutor()
  private val main = Handler(Looper.getMainLooper())

  @Volatile
  private var owner: WeakReference<Activity>? = null

  /**
   * Called from the app's main activity's `onCreate` and `onNewIntent`. True when the app must show a
   * screen for the flow (read it with [PassFlows.pending]); false when the intent is no flow, or the
   * flow is answered at once (a direct entry of a credential list, with the vault unlocked).
   */
  fun onIntent(activity: Activity, intent: Intent?): Boolean {
    if (intent == null) return false
    val extras = PassIntents.stringExtrasOf(intent)
    val flow = FlowCodec.decode(intent.action, extras) ?: return false
    val source = sourceOf(intent, extras)
    owner = WeakReference(activity)
    if (!PassAccount.ensureInstalled(activity)) {
      // No account to answer from: the request is refused now, not left waiting for a screen.
      deliver(activity, source, flow, PickResult.Cancelled)
      return false
    }

    if (source is Source.Save && PassHost.isUnlocked()) {
      // Unlocked since the save was asked: it is written at once.
      saveHeld(activity, source.id)
      return true
    }

    val directItem = extras[FlowCodec.EXTRA_ITEM_ID]
    if (flow is FlowRequest.Pick && directItem != null) {
      val choice = PickResult.Chosen(directItem, LinkChoice.ONCE)
      if (PassHost.isUnlocked()) {
        deliver(activity, source, flow, choice)
        return false
      }
      PassFlows.start(FlowRequest.Unlock()) { result -> afterUnlock(activity, source, flow, result) { deliver(activity, source, flow, choice) } }
      return true
    }
    if ((flow is FlowRequest.Pick || flow is FlowRequest.Generate) && !PassHost.isUnlocked()) {
      // A picker and the generator need the vault: the unlock comes first, then the screen asked for.
      PassFlows.start(FlowRequest.Unlock()) { result -> afterUnlock(activity, source, flow, result) { PassFlows.start(flow) { deliver(activity, source, flow, it) } } }
      return true
    }
    val shown = if (source is Source.Save) FlowRequest.Unlock(toSave = true) else flow
    PassFlows.start(shown) { result -> deliver(activity, source, shown, result) }
    return true
  }

  /** Called from the app's main activity's `onDestroy`: a flow it was showing ends unanswered. */
  fun onDestroy(activity: Activity) {
    if (owner?.get() === activity) {
      owner = null
      PassFlows.cancel()
    }
  }

  private fun afterUnlock(activity: Activity, source: Source, flow: FlowRequest, result: PickResult, then: () -> Unit) {
    if (result == PickResult.Unlocked && PassHost.isUnlocked()) then() else deliver(activity, source, flow, PickResult.Cancelled)
  }

  private fun deliver(activity: Activity, source: Source, flow: FlowRequest, result: PickResult) {
    if (source is Source.Save && result == PickResult.Unlocked) {
      saveHeld(activity, source.id)
      return
    }
    val context = activity.applicationContext
    worker.execute {
      val answer = try {
        answer(context, source, flow, result)
      } catch (error: Exception) {
        // The class only: a message could carry data.
        Log.w(TAG, "A flow could not be answered: ${error.javaClass.simpleName}")
        failure(context, source)
      }
      main.post { finish(activity, answer) }
    }
  }

  /**
   * Writes the login held as [id], then leaves the app open to say so. A refused save keeps the login and
   * asks whether to try again.
   */
  private fun saveHeld(activity: Activity, id: String) {
    val context = activity.applicationContext
    worker.execute {
      val login = PendingSaves.take(id)
      if (login == null) {
        main.post {
          Toast.makeText(context, R.string.pass_save_failed, Toast.LENGTH_LONG).show()
          finish(activity, Answer.CANCELLED)
        }
        return@execute
      }
      try {
        if (AutofillResponses.save(login)) {
          PassFlows.start(FlowRequest.Saved(login.caller)) { main.post { finish(activity, Answer.ok(null)) } }
        } else {
          main.post { finish(activity, Answer.ok(null)) }
        }
      } catch (error: Exception) {
        Log.w(TAG, "The save failed: ${error.javaClass.simpleName}")
        val again = PendingSaves.hold(login)
        PassFlows.start(FlowRequest.SaveFailed) { result ->
          if (result == PickResult.Unlocked) {
            saveHeld(activity, again)
          } else {
            PendingSaves.take(again)
            main.post { finish(activity, Answer.CANCELLED) }
          }
        }
      }
    }
  }

  private fun finish(activity: Activity, answer: Answer) {
    if (activity.isFinishing || activity.isDestroyed) return
    activity.setResult(answer.code, answer.data)
    activity.finish()
  }

  private fun answer(context: Context, source: Source, flow: FlowRequest, result: PickResult): Answer = when (result) {
    PickResult.Cancelled -> {
      // Not unlocked: what was typed is forgotten.
      if (source is Source.Save) PendingSaves.take(source.id)
      Answer.CANCELLED
    }
    PickResult.Unlocked ->
      if (flow is FlowRequest.Unlock && PassHost.isUnlocked()) unlocked(context, source) else Answer.CANCELLED
    is PickResult.Generated ->
      if (flow is FlowRequest.Generate && source is Source.Autofill) generated(context, source.target, result) else Answer.CANCELLED
    is PickResult.Chosen ->
      if (flow is FlowRequest.Pick) chosen(context, source, flow.request, result) else Answer.CANCELLED
  }

  /** The unlock is done: an autofill gets its fields' datasets, a credential list its entries, a save is written. */
  private fun unlocked(context: Context, source: Source): Answer = when (source) {
    is Source.Autofill -> {
      val plan = FillPlanner.plan(source.target.fields, source.target.caller, AutofillResponses.unlockedItems(), locked = false)
      Answer.ok(Intent().putExtra(AutofillManager.EXTRA_AUTHENTICATION_RESULT, AutofillResponses.responseFor(context, source.target, plan)))
    }
    is Source.CredentialBegin -> {
      val caller = CredentialResponses.callerOf(source.request.callingAppInfo) ?: return Answer.CANCELLED
      val intent = Intent()
      PendingIntentHandler.setBeginGetCredentialResponse(intent, CredentialResponses.beginGet(context, source.request, caller))
      Answer.ok(intent)
    }
    else -> Answer.ok(null)
  }

  private fun generated(context: Context, target: AutofillTarget, result: PickResult.Generated): Answer {
    val dataset = AutofillResponses.datasetOfPassword(context, target, result.password) ?: return Answer.CANCELLED
    return Answer.ok(Intent().putExtra(AutofillManager.EXTRA_AUTHENTICATION_RESULT, dataset))
  }

  /** The person chose an item: the link is written if asked, then the item answers the source. */
  private fun chosen(context: Context, source: Source, request: PickRequest, choice: PickResult.Chosen): Answer {
    if (request.purpose == PickPurpose.FILL && choice.link == LinkChoice.ALWAYS && choice.itemId != NEW_ITEM) {
      writeLink(request.caller, choice.itemId)
    }
    return when (source) {
      is Source.Autofill -> {
        val dataset = AutofillResponses.datasetOfItem(context, source.target, choice.itemId) ?: return Answer.CANCELLED
        Answer.ok(Intent().putExtra(AutofillManager.EXTRA_AUTHENTICATION_RESULT, dataset))
      }
      is Source.CredentialGet -> {
        val item = itemOf(choice.itemId) ?: return Answer.CANCELLED
        Answer.ok(CredentialResponses.answerGet(source.request, request, item))
      }
      is Source.CredentialCreate ->
        Answer.ok(CredentialResponses.answerCreate(source.request, request, choice.itemId, AutofillResponses.unlockedItems()))
      else -> Answer.ok(null)
    }
  }

  /** The "always" write: the caller goes into the item's addresses, and nothing else of the item changes. */
  private fun writeLink(caller: Caller, itemId: String) {
    val item = itemOf(itemId) ?: return
    val login = item.content as? LoginContent ?: return
    val linked = AlwaysLink.withLink(login, caller) ?: return
    try {
      PassHost.vault().updateItem(item, linked)
    } catch (error: Exception) {
      Log.w(TAG, "The link could not be saved: ${error.javaClass.simpleName}")
    }
  }

  private fun itemOf(itemId: String): DecryptedItem? = AutofillResponses.unlockedItems().firstOrNull { it.id == itemId }

  /** The answer when a handoff fails: credential requests get their error; an autofill is cancelled; a save says so. */
  private fun failure(context: Context, source: Source): Answer = when (source) {
    is Source.CredentialGet, is Source.CredentialBegin -> Answer.ok(Intent().also {
      PendingIntentHandler.setGetCredentialException(it, GetCredentialUnknownException(context.getString(R.string.pass_credential_failed)))
    })
    is Source.CredentialCreate -> Answer.ok(Intent().also {
      PendingIntentHandler.setCreateCredentialException(it, CreateCredentialUnknownException(context.getString(R.string.pass_credential_failed)))
    })
    is Source.Save -> {
      main.post { Toast.makeText(context, R.string.pass_save_failed, Toast.LENGTH_LONG).show() }
      Answer.CANCELLED
    }
    else -> Answer.CANCELLED
  }

  private fun sourceOf(intent: Intent, extras: Map<String, String>): Source {
    if (extras[FlowCodec.EXTRA_SOURCE] == PassIntents.SOURCE_AUTOFILL) {
      PassIntents.autofillTargetOf(intent, extras)?.let { return Source.Autofill(it) }
    }
    if (extras[FlowCodec.EXTRA_SOURCE] == PassIntents.SOURCE_SAVE) {
      extras[PassIntents.EXTRA_SAVE_ID]?.let { return Source.Save(it) }
    }
    PendingIntentHandler.retrieveProviderGetCredentialRequest(intent)?.let { return Source.CredentialGet(it) }
    PendingIntentHandler.retrieveProviderCreateCredentialRequest(intent)?.let { return Source.CredentialCreate(it) }
    PendingIntentHandler.retrieveBeginGetCredentialRequest(intent)?.let { return Source.CredentialBegin(it) }
    return Source.Plain
  }

  /** Where a flow came from, and what its answer must be built from. */
  private sealed interface Source {
    data class Autofill(val target: AutofillTarget) : Source
    data class CredentialBegin(val request: BeginGetCredentialRequest) : Source
    data class CredentialGet(val request: ProviderGetCredentialRequest) : Source
    data class CredentialCreate(val request: ProviderCreateCredentialRequest) : Source
    data class Save(val id: String) : Source
    object Plain : Source
  }

  /** The result code and data an activity finishes with. */
  private class Answer(val code: Int, val data: Intent?) {
    companion object {
      val CANCELLED = Answer(Activity.RESULT_CANCELED, null)

      fun ok(data: Intent?) = Answer(Activity.RESULT_OK, data)
    }
  }
}
