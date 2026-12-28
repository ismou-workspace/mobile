package net.ismou.pass.autofill

import android.app.assist.AssistStructure
import android.content.Context
import android.content.pm.PackageManager
import android.content.pm.Signature
import android.os.Build
import android.text.InputType
import android.view.View
import android.view.autofill.AutofillId
import android.view.inputmethod.InlineSuggestionsRequest
import java.security.MessageDigest

/** What an autofill structure says of its page: the caller, the fillable fields, and the text typed in each (for a save). */
internal class PageRead(
  val caller: Caller,
  val fields: List<FieldInfo>,
  val ids: List<AutofillId>,
  val typed: Map<Int, String>,
) {
  fun target(inline: InlineSuggestionsRequest? = null): AutofillTarget = AutofillTarget(caller, fields, ids, inline)
}

/** Reads an [AssistStructure]: the framework's view tree, reduced to the plain data the planner takes. */
internal object StructureReader {
  fun read(context: Context, structure: AssistStructure): PageRead {
    val nodes = ArrayList<AssistStructure.ViewNode>()
    for (window in 0 until structure.windowNodeCount) {
      collect(structure.getWindowNodeAt(window).rootViewNode, nodes)
    }

    var webDomain: String? = null
    var webScheme: String? = null
    val ids = ArrayList<AutofillId>()
    val fields = ArrayList<FieldInfo>()
    val typed = HashMap<Int, String>()
    val seen = HashSet<AutofillId>()
    // Hidden inputs (a page's decoys, its other steps) are left out while a visible one exists: a value written
    // in one the page re-renders is the page resetting the real field.
    val anyVisible = nodes.any { it.autofillId != null && it.visibility == View.VISIBLE && hintsOf(it).isNotEmpty() }
    for (node in nodes) {
      // The first page a browser reports: a non-browser's domain is ignored by CallerResolver anyway.
      if (webDomain == null && node.webDomain != null) {
        webDomain = node.webDomain
        webScheme = node.webScheme
      }
      val id = node.autofillId ?: continue
      val hints = hintsOf(node)
      if (hints.isEmpty()) continue
      if (node.autofillType != View.AUTOFILL_TYPE_TEXT) continue
      if (anyVisible && node.visibility != View.VISIBLE) continue
      if (!seen.add(id)) continue
      val index = ids.size
      ids += id
      fields += FieldInfo(index, hints)
      node.autofillValue?.takeIf { it.isText }?.let { typed[index] = it.textValue.toString() }
    }

    val packageName = structure.activityComponent?.packageName.orEmpty()
    val caller = CallerResolver.resolve(
      activityPackage = packageName,
      activityDigests = CertificateDigests.of(context, packageName),
      webScheme = webScheme,
      webDomain = webDomain,
    )
    return PageRead(caller, fields, ids, typed)
  }

  private fun collect(node: AssistStructure.ViewNode?, out: MutableList<AssistStructure.ViewNode>) {
    if (node == null) return
    out += node
    for (child in 0 until node.childCount) collect(node.getChildAt(child), out)
  }

  private fun hintsOf(node: AssistStructure.ViewNode): Set<Hint> {
    val hints = HashSet<Hint>()
    for (name in node.autofillHints.orEmpty()) hintOf(name)?.let { hints += it }
    // Browsers report `autocomplete="new-password"` on the node's HTML, not always as a hint.
    if (node.htmlInfo?.attributes.orEmpty().any { it.first == "autocomplete" && it.second == "new-password" }) {
      hints += Hint.NEW_PASSWORD
    }
    if (Hint.NEW_PASSWORD in hints) hints += Hint.PASSWORD
    // A password input with no hint is still a password field.
    if (hints.isEmpty() && isPasswordInput(node.inputType)) hints += Hint.PASSWORD
    return hints
  }

  private fun isPasswordInput(type: Int): Boolean {
    val variation = type and InputType.TYPE_MASK_VARIATION
    return when (type and InputType.TYPE_MASK_CLASS) {
      InputType.TYPE_CLASS_TEXT -> variation == InputType.TYPE_TEXT_VARIATION_PASSWORD ||
        variation == InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD ||
        variation == InputType.TYPE_TEXT_VARIATION_WEB_PASSWORD
      InputType.TYPE_CLASS_NUMBER -> variation == InputType.TYPE_NUMBER_VARIATION_PASSWORD
      else -> false
    }
  }

  /**
   * The autofill hint of the framework's constants, as the planner's [Hint]. The SDK has no constants for
   * cardholder, given/family name or SMS code hints: those are not mapped (see the report).
   */
  private fun hintOf(name: String): Hint? = when (name) {
    View.AUTOFILL_HINT_USERNAME -> Hint.USERNAME
    View.AUTOFILL_HINT_EMAIL_ADDRESS -> Hint.EMAIL
    View.AUTOFILL_HINT_PASSWORD -> Hint.PASSWORD
    // androidx.autofill's and HTML's names: the SDK has no constant.
    "newPassword", "new-password" -> Hint.NEW_PASSWORD
    View.AUTOFILL_HINT_CREDIT_CARD_NUMBER -> Hint.CARD_NUMBER
    View.AUTOFILL_HINT_CREDIT_CARD_SECURITY_CODE -> Hint.CARD_CODE
    View.AUTOFILL_HINT_CREDIT_CARD_EXPIRATION_DATE -> Hint.CARD_EXPIRY_DATE
    View.AUTOFILL_HINT_CREDIT_CARD_EXPIRATION_MONTH -> Hint.CARD_EXPIRY_MONTH
    View.AUTOFILL_HINT_CREDIT_CARD_EXPIRATION_YEAR -> Hint.CARD_EXPIRY_YEAR
    View.AUTOFILL_HINT_NAME -> Hint.NAME
    View.AUTOFILL_HINT_PHONE -> Hint.PHONE
    View.AUTOFILL_HINT_POSTAL_ADDRESS -> Hint.ADDRESS
    View.AUTOFILL_HINT_POSTAL_CODE -> Hint.POSTAL_CODE
    else -> null
  }
}

/** The SHA-256 digests of a package's signing certificates, as the browsers' allow-list compares them. */
internal object CertificateDigests {
  fun of(context: Context, packageName: String): List<String> {
    if (packageName.isEmpty()) return emptyList()
    val packages = context.packageManager
    return try {
      val signatures: Array<Signature> = if (Build.VERSION.SDK_INT >= 28) {
        val signing = packages.getPackageInfo(packageName, PackageManager.GET_SIGNING_CERTIFICATES).signingInfo
          ?: return emptyList()
        if (signing.hasMultipleSigners()) signing.apkContentsSigners else signing.signingCertificateHistory
      } else {
        @Suppress("DEPRECATION")
        packages.getPackageInfo(packageName, PackageManager.GET_SIGNATURES).signatures ?: return emptyList()
      }
      signatures.map { sha256Hex(it.toByteArray()) }
    } catch (error: PackageManager.NameNotFoundException) {
      emptyList()
    }
  }

  private fun sha256Hex(bytes: ByteArray): String =
    MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) }
}
