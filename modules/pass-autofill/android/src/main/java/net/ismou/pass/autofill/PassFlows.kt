package net.ismou.pass.autofill

import kotlin.coroutines.suspendCoroutine

/** The kind of item the picker shows. [PASSKEY] is a passkey's login (a passkey creation picks one too). */
enum class PickKind(val wire: String) {
  LOGIN("login"), CARD("card"), IDENTITY("identity"), PASSKEY("passkey");

  companion object {
    fun of(wire: String?): PickKind? = entries.firstOrNull { it.wire == wire }
  }
}

/** Why the picker opens: to fill, or to save a login or a passkey made by the caller. */
enum class PickPurpose(val wire: String) {
  FILL("fill"), SAVE_LOGIN("save-login"), SAVE_PASSKEY("save-passkey");

  companion object {
    fun of(wire: String?): PickPurpose? = entries.firstOrNull { it.wire == wire }
  }
}

/** Whether the choice is for this time only, or also written into the item's addresses. */
enum class LinkChoice(val wire: String) {
  ONCE("once"), ALWAYS("always");

  companion object {
    fun of(wire: String?): LinkChoice? = entries.firstOrNull { it.wire == wire }
  }
}

/** What the picker shows: the kind, why it opens, who asks, and the passkey's rpId when there is one. */
data class PickRequest(
  val kind: PickKind,
  val purpose: PickPurpose,
  val caller: Caller,
  val rpId: String? = null,
)

/** A flow the Pass app runs: the picker for a request, or the unlock. */
sealed interface FlowRequest {
  data class Pick(val request: PickRequest) : FlowRequest
  /** [toSave]: a login waits to be written, and the unlock screen says so. */
  data class Unlock(val toSave: Boolean = false) : FlowRequest

  /** A strong password for a new-password field: the app makes it with the account's generator. */
  data class Generate(val caller: Caller) : FlowRequest

  /** A login was saved by opening the app: it says so, and offers never to save for [caller] again. */
  data class Saved(val caller: Caller) : FlowRequest

  /** The server refused a save: try again ([PickResult.Unlocked]) or drop it ([PickResult.Cancelled]). */
  object SaveFailed : FlowRequest
}

/** The app's answer to a flow. */
sealed interface PickResult {
  /** An item, and whether the caller is linked to it. [NEW_ITEM] is a new login (a save). */
  data class Chosen(val itemId: String, val link: LinkChoice) : PickResult

  /** The person stopped: nothing is filled, nothing is written. */
  object Cancelled : PickResult

  /** The vault is unlocked: the flow answers with the unlocked items. */
  object Unlocked : PickResult

  /** The password made for a [FlowRequest.Generate]. Not a data class: it must not be printed. */
  class Generated(val password: String) : PickResult
}

/** The `itemId` of a save into a new login. */
const val NEW_ITEM = "new"

/**
 * The bridge between the Kotlin services and the Pass app's screens (the picker and the unlock).
 *
 * A service starts the Pass app's `MainActivity` with [ACTION_PICK] or [ACTION_UNLOCK] (see
 * [FlowCodec] for the extras). The app shows the matching screen, reads [pending] to learn what to
 * show, and calls [complete] once the person has answered. That resolves the flow: the handoff
 * (fill, write the link, set the result, finish the activity) then runs on the Kotlin side.
 *
 * One flow is pending at a time: a new one cancels the one before it. The flow lives in the process,
 * so the app must call [cancel] when its activity is destroyed before an answer.
 */
object PassFlows {
  const val ACTION_PICK = "net.ismou.pass.PICK"
  const val ACTION_UNLOCK = "net.ismou.pass.UNLOCK"
  const val ACTION_GENERATE = "net.ismou.pass.GENERATE"
  const val ACTION_SETTINGS = "net.ismou.pass.SETTINGS"

  private val lock = Any()
  private var pending: Pending? = null
  private var listener: ((FlowRequest?) -> Unit)? = null

  private class Pending(val request: FlowRequest, val deliver: (PickResult) -> Unit)

  /** The flow waiting for the app's answer, or `null`. */
  fun pending(): FlowRequest? = synchronized(lock) { pending?.request }

  /**
   * Told each time a flow starts (`request`) or ends (`null`): the app's screens listen for it while
   * they are shown. One listener; it is called on the thread that starts or completes the flow.
   */
  fun setListener(listener: ((FlowRequest?) -> Unit)?) {
    synchronized(lock) { this.listener = listener }
  }

  /** Starts [request]. [onResult] is called once, with the app's answer (or [PickResult.Cancelled] if superseded). */
  fun start(request: FlowRequest, onResult: (PickResult) -> Unit) {
    val (superseded, observer) = synchronized(lock) {
      val previous = pending
      pending = Pending(request, onResult)
      previous to listener
    }
    superseded?.deliver?.invoke(PickResult.Cancelled)
    observer?.invoke(request)
  }

  /** Suspends until the app completes the pick of [request]. */
  suspend fun pick(request: PickRequest): PickResult = await(FlowRequest.Pick(request))

  /** Suspends until the app completes the unlock: [PickResult.Unlocked] or [PickResult.Cancelled]. */
  suspend fun unlock(): PickResult = await(FlowRequest.Unlock())

  /** The app's answer to the pending flow. False when no flow is waiting. */
  fun complete(result: PickResult): Boolean {
    val (finished, observer) = synchronized(lock) {
      val waiting = pending ?: return false
      pending = null
      waiting to listener
    }
    // The end is announced before the answer runs: an answer may start the next flow, and that must come last.
    observer?.invoke(null)
    finished.deliver(result)
    return true
  }

  /** Ends the pending flow as cancelled. False when none is waiting. */
  fun cancel(): Boolean = complete(PickResult.Cancelled)

  private suspend fun await(request: FlowRequest): PickResult =
    suspendCoroutine { continuation -> start(request) { continuation.resumeWith(Result.success(it)) } }
}

/**
 * The extras of the picker and unlock intents, as plain strings (no Android type): the service writes
 * them, the activity reads them back. A caller's web origin is three extras; an app is its package.
 */
object FlowCodec {
  const val EXTRA_SOURCE = "net.ismou.pass.extra.SOURCE"
  const val EXTRA_KIND = "net.ismou.pass.extra.KIND"
  const val EXTRA_PURPOSE = "net.ismou.pass.extra.PURPOSE"
  const val EXTRA_CALLER_PACKAGE = "net.ismou.pass.extra.CALLER_PACKAGE"
  const val EXTRA_WEB_SCHEME = "net.ismou.pass.extra.WEB_SCHEME"
  const val EXTRA_WEB_HOST = "net.ismou.pass.extra.WEB_HOST"
  const val EXTRA_RP_ID = "net.ismou.pass.extra.RP_ID"
  /** Set when the entry already names the item: the answer is that item, with no picker. */
  const val EXTRA_ITEM_ID = "net.ismou.pass.extra.ITEM_ID"

  /** The extras for [request] (its action is set by the caller of this function). */
  fun encode(request: PickRequest): Map<String, String> {
    val out = linkedMapOf(
      EXTRA_KIND to request.kind.wire,
      EXTRA_PURPOSE to request.purpose.wire,
    )
    out.putAll(encodeCaller(request.caller))
    request.rpId?.let { out[EXTRA_RP_ID] = it }
    return out
  }

  fun encodeCaller(caller: Caller): Map<String, String> = when (caller) {
    is Caller.App -> mapOf(EXTRA_CALLER_PACKAGE to caller.packageName)
    is Caller.Web -> mapOf(
      EXTRA_CALLER_PACKAGE to caller.browserPackage,
      EXTRA_WEB_SCHEME to caller.scheme,
      EXTRA_WEB_HOST to caller.host,
    )
  }

  /** The caller the extras name, `null` when the package is missing or a web origin is malformed. */
  fun decodeCaller(extras: Map<String, String>): Caller? {
    val packageName = extras[EXTRA_CALLER_PACKAGE]?.takeIf { it.isNotEmpty() } ?: return null
    val host = extras[EXTRA_WEB_HOST] ?: return Caller.App(packageName)
    val scheme = extras[EXTRA_WEB_SCHEME]
    if (scheme != "http" && scheme != "https") return null
    return Caller.Web(packageName, scheme, host)
  }

  /** The autofill fields as extras: `index=HINT,HINT` per field, the hints by name (see [Hint]). */
  fun encodeFields(fields: List<FieldInfo>): List<String> =
    fields.map { field -> field.index.toString() + "=" + field.hints.map { it.name }.sorted().joinToString(",") }

  /** The fields the extras name; a malformed entry is left out. */
  fun decodeFields(encoded: List<String>): List<FieldInfo> = encoded.mapNotNull { entry ->
    val index = entry.substringBefore('=').toIntOrNull() ?: return@mapNotNull null
    val hints = entry.substringAfter('=', "").split(',').filter { it.isNotEmpty() }.mapNotNull { name ->
      Hint.entries.firstOrNull { it.name == name }
    }.toSet()
    FieldInfo(index, hints)
  }

  /** The flow the action and extras name; `null` when they name none (or are malformed). */
  fun decode(action: String?, extras: Map<String, String>): FlowRequest? = when (action) {
    PassFlows.ACTION_UNLOCK -> FlowRequest.Unlock()
    PassFlows.ACTION_GENERATE -> decodeCaller(extras)?.let { FlowRequest.Generate(it) }
    PassFlows.ACTION_PICK -> {
      val kind = PickKind.of(extras[EXTRA_KIND])
      val purpose = PickPurpose.of(extras[EXTRA_PURPOSE]) ?: PickPurpose.FILL
      val caller = decodeCaller(extras)
      if (kind == null || caller == null) null
      else FlowRequest.Pick(PickRequest(kind, purpose, caller, extras[EXTRA_RP_ID]))
    }
    else -> null
  }
}
