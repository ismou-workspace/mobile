package net.ismou.pass.autofill

import android.app.PendingIntent
import android.content.Context
import android.content.IntentSender
import android.content.Intent
import android.os.Build
import android.view.autofill.AutofillId
import android.view.inputmethod.InlineSuggestionsRequest
import java.util.concurrent.atomic.AtomicInteger

/**
 * The page a fill request is for, as the flows need it: its caller, its fields (the index of each is
 * its position in [ids]), the AutofillIds to fill, and the inline request of the keyboard (null when
 * it shows no inline suggestions). The picker and the unlock receive it as extras.
 */
internal class AutofillTarget(
  val caller: Caller,
  val fields: List<FieldInfo>,
  val ids: List<AutofillId>,
  val inline: InlineSuggestionsRequest? = null,
)

/** The intents and pending intents that start the Pass app's flows. */
internal object PassIntents {
  /** The Pass app's main activity (apps/pass), which runs the picker and the unlock screens. */
  const val PASS_ACTIVITY = "net.ismou.pass.MainActivity"

  /** The extras that carry an autofill page: the AutofillIds, and the fields (see [FlowCodec.encodeFields]). */
  const val EXTRA_AUTOFILL_IDS = "net.ismou.pass.extra.AUTOFILL_IDS"
  const val EXTRA_AUTOFILL_FIELDS = "net.ismou.pass.extra.AUTOFILL_FIELDS"
  const val EXTRA_AUTOFILL_INLINE = "net.ismou.pass.extra.AUTOFILL_INLINE"

  const val SOURCE_AUTOFILL = "autofill"
  const val SOURCE_CREDENTIAL = "credential"
  const val SOURCE_SAVE = "save"

  /** The login a save waits to write ([PendingSaves]): its id, never the login. */
  const val EXTRA_SAVE_ID = "net.ismou.pass.extra.SAVE_ID"

  private val requestCodes = AtomicInteger(1)

  /** An intent to the Pass app's activity with [action], the [extras] and the [source] of the flow. */
  fun flowIntent(context: Context, action: String, extras: Map<String, String>, source: String): Intent {
    val intent = Intent(action)
      .setClassName(context.packageName, PASS_ACTIVITY)
      .putExtra(FlowCodec.EXTRA_SOURCE, source)
    for ((key, value) in extras) intent.putExtra(key, value)
    return intent
  }

  /** A pending intent that starts the flow when the system fires it (a credential entry). */
  fun activityPendingIntent(context: Context, intent: Intent): PendingIntent {
    val mutable = if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0
    return PendingIntent.getActivity(
      context,
      requestCodes.incrementAndGet(),
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or mutable,
    )
  }

  /** The sender an autofill entry starts: the flow, with the page's ids and fields as extras. */
  fun autofillSender(context: Context, action: String, extras: Map<String, String>, target: AutofillTarget): IntentSender {
    val intent = putAutofillTarget(flowIntent(context, action, extras, SOURCE_AUTOFILL), target)
    return activityPendingIntent(context, intent).intentSender
  }

  /** The sender a save starts while the vault is locked: the unlock, then the save of the login held as [saveId]. */
  fun saveSender(context: Context, saveId: String): IntentSender {
    val intent = flowIntent(context, PassFlows.ACTION_UNLOCK, mapOf(EXTRA_SAVE_ID to saveId), SOURCE_SAVE)
    return activityPendingIntent(context, intent).intentSender
  }

  /**
   * The sender of an item that is locked: the item's authentication ([ItemAuthActivity]) answers the dataset of
   * [itemId] for the page. The picker the fallback opens is the same flow as [autofillSender]'s.
   */
  fun itemAuthSender(context: Context, itemId: String, kind: PickKind, target: AutofillTarget): IntentSender {
    val extras = FlowCodec.encode(PickRequest(kind, PickPurpose.FILL, target.caller)) + (FlowCodec.EXTRA_ITEM_ID to itemId)
    val intent = putAutofillTarget(itemAuthIntent(context, extras, SOURCE_AUTOFILL), target)
    return activityPendingIntent(context, intent).intentSender
  }

  /** The intent of [ItemAuthActivity] for the item [itemId], with the flow [extras] and the [source] it answers. */
  fun itemAuthIntent(context: Context, extras: Map<String, String>, source: String): Intent {
    val intent = Intent(ItemAuthActivity.ACTION)
      .setClassName(context.packageName, ItemAuthActivity::class.java.name)
      .putExtra(FlowCodec.EXTRA_SOURCE, source)
    for ((key, value) in extras) intent.putExtra(key, value)
    return intent
  }

  /** The page of an autofill request, as the extras of the flows carry it. */
  private fun putAutofillTarget(intent: Intent, target: AutofillTarget): Intent = intent
    .putParcelableArrayListExtra(EXTRA_AUTOFILL_IDS, ArrayList(target.ids))
    .putStringArrayListExtra(EXTRA_AUTOFILL_FIELDS, ArrayList(FlowCodec.encodeFields(target.fields)))
    .putExtra(EXTRA_AUTOFILL_INLINE, target.inline)

  /** The autofill page an intent carries, `null` when it carries none (or a malformed one). */
  @Suppress("DEPRECATION")
  fun autofillTargetOf(intent: Intent, extras: Map<String, String>): AutofillTarget? {
    val caller = FlowCodec.decodeCaller(extras) ?: return null
    val ids = intent.getParcelableArrayListExtra<AutofillId>(EXTRA_AUTOFILL_IDS) ?: return null
    val fields = FlowCodec.decodeFields(intent.getStringArrayListExtra(EXTRA_AUTOFILL_FIELDS) ?: return null)
    if (fields.any { it.index !in ids.indices }) return null
    val inline = intent.getParcelableExtra<InlineSuggestionsRequest>(EXTRA_AUTOFILL_INLINE)
    return AutofillTarget(caller, fields, ids, inline)
  }

  /** The string extras of an intent, the Pass ones only. */
  fun stringExtrasOf(intent: Intent): Map<String, String> {
    val out = LinkedHashMap<String, String>()
    val extras = intent.extras ?: return out
    for (key in extras.keySet()) {
      if (!key.startsWith("net.ismou.pass.extra.")) continue
      intent.getStringExtra(key)?.let { out[key] = it }
    }
    return out
  }
}
