package net.ismou.pass.autofill

import android.app.assist.AssistStructure
import android.content.Context
import android.os.Build
import android.service.autofill.Dataset
import android.service.autofill.FillResponse
import android.service.autofill.InlinePresentation
import android.service.autofill.SaveInfo
import android.view.View
import android.view.autofill.AutofillId
import android.view.autofill.AutofillValue
import android.view.inputmethod.InlineSuggestionsRequest
import android.widget.RemoteViews
import net.ismou.pass.vault.model.DecryptedItem
import net.ismou.pass.vault.model.LoginContent

/** Builds the autofill responses: the datasets of a page, the unlock entry, and the save of what was typed. */
internal object AutofillResponses {
  private const val ACTION_PICK = PassFlows.ACTION_PICK
  private const val ACTION_UNLOCK = PassFlows.ACTION_UNLOCK

  /**
   * The response to a fill request. Null when the page has nothing Pass fills. While the vault is locked, the
   * items come from the suggestion index (when it is on), never from the vault.
   * [inline] is the keyboard's request for inline suggestions (null when it shows none): the datasets then carry a presentation for its strip.
   */
  fun fill(context: Context, structure: AssistStructure, inline: InlineSuggestionsRequest?): FillResponse? {
    if (!PassAccount.ensureInstalled(context)) return null
    val page = StructureReader.read(context, structure)
    if (page.fields.isEmpty()) return null
    val plan = if (PassHost.isUnlocked()) {
      FillPlanner.plan(page.fields, page.caller, unlockedItems(), locked = false)
    } else {
      PassHost.lockedSuggestions()?.let { FillPlanner.planLocked(page.fields, page.caller, it) }
        ?: FillPlanner.plan(page.fields, page.caller, emptyList(), locked = true)
    }
    return responseFor(context, page.target(inline), plan)
  }

  /** The response for a plan against [target]: the unlock entry when locked, else the datasets (and the save). */
  fun responseFor(context: Context, target: AutofillTarget, plan: FillPlan): FillResponse? {
    return when (plan) {
      FillPlan.Nothing -> null
      is FillPlan.Locked -> {
        val label = context.getString(R.string.pass_autofill_unlock)
        val ids = plan.fieldIndexes.map { target.ids[it] }.toTypedArray()
        val sender = PassIntents.autofillSender(context, ACTION_UNLOCK, FlowCodec.encodeCaller(target.caller), target)
        val builder = FillResponse.Builder()
        // The single entry is the strip's first suggestion: it shows even while the vault is locked.
        val inlineEntry = if (inlineMax(target) > 0) target.inline?.let { InlinePresentations.of(context, it, 0, label) } else null
        if (inlineEntry != null) {
          builder.setAuthentication(ids, sender, presentation(context, label), inlineEntry)
        } else {
          builder.setAuthentication(ids, sender, presentation(context, label))
        }
        builder.build()
      }
      is FillPlan.LockedItems -> if (plan.datasets.isEmpty()) null else {
        val builder = FillResponse.Builder()
        addDatasets(context, target, plan.datasets, builder, locked = true)
        builder.build()
      }
      is FillPlan.Unlocked -> if (plan.datasets.isEmpty()) null else {
        val builder = FillResponse.Builder()
        addDatasets(context, target, plan.datasets, builder, locked = false)
        if (!isNeverSaved(target.caller)) saveInfoOf(target)?.let { builder.setSaveInfo(it) }
        builder.build()
      }
    }
  }

  /**
   * The datasets of a plan. With a keyboard strip (inline request), the response holds only the datasets chosen for the
   * strip, each with its inline presentation: a response that mixes datasets with and without one makes the system fall
   * back to the popup for all of them. Without a strip (or when a presentation can't be built), every dataset is a popup row.
   */
  private fun addDatasets(context: Context, target: AutofillTarget, datasets: List<PlannedDataset>, builder: FillResponse.Builder, locked: Boolean) {
    val chosen = InlineSelection.choose(datasets, inlineMax(target))
    val labels = ChipLabels.of(datasets)
    val inlines = chosen.withIndex().associate { (position, index) -> index to inlineOf(context, target, position, datasets[index], labels[index]) }
    if (chosen.isNotEmpty() && inlines.values.all { it != null }) {
      for (index in chosen) builder.addDataset(datasetOf(context, target, datasets[index], inlines[index], locked))
    } else {
      for (planned in datasets) builder.addDataset(datasetOf(context, target, planned, null, locked))
    }
  }

  /** The dataset of one item, for the item the person picked: its values for the page's fields. Null when it fills none. */
  fun datasetOfItem(context: Context, target: AutofillTarget, itemId: String): Dataset? {
    val item = unlockedItems().firstOrNull { it.id == itemId } ?: return null
    val values = FillPlanner.valuesFor(item, target.fields)
    if (values.isEmpty()) return null
    val presentation = presentation(context, item.content.common.title.ifBlank { context.getString(R.string.pass_autofill_untitled) })
    val builder = Dataset.Builder(presentation)
    for ((index, value) in values) builder.setValue(target.ids[index], AutofillValue.forText(value), presentation)
    return builder.build()
  }

  /** The dataset that writes a password made by Pass in the page's new-password fields. */
  fun datasetOfPassword(context: Context, target: AutofillTarget, password: String): Dataset? {
    val fields = target.fields.filter { Hint.NEW_PASSWORD in it.hints }
    if (fields.isEmpty()) return null
    val presentation = presentation(context, context.getString(R.string.pass_autofill_strong))
    val builder = Dataset.Builder(presentation)
    for (field in fields) builder.setValue(target.ids[field.index], AutofillValue.forText(password), presentation)
    return builder.build()
  }

  /** Whether the account never wants a save offered here, as the last sync knows it. */
  private fun isNeverSaved(caller: Caller): Boolean =
    PassHost.vault().cachedSettings()?.let { NeverSave.covers(caller, it.content) } == true

  /** The items of the unlocked vault, from the cache (decrypted here: the caller checked it is unlocked). */
  fun unlockedItems(): List<DecryptedItem> =
    PassHost.vault().decryptItems(PassHost.cache().load()?.items.orEmpty()).items

  /** The login the person typed in the page; `null` when it has no password field. */
  fun typedLogin(context: Context, structure: AssistStructure): TypedLogin? {
    val page = StructureReader.read(context, structure)
    val passwordField = FillPlanner.savedPasswordField(page.fields) ?: return null
    val password = page.typed[passwordField.index].orEmpty()
    val username = page.fields.firstOrNull { it.index != passwordField.index && (Hint.USERNAME in it.hints || Hint.EMAIL in it.hints) }
      ?.let { page.typed[it.index] }
      .orEmpty()
    return TypedLogin(page.caller, username, password)
  }

  /**
   * Saves [login], when it is a password Pass does not hold yet and its site or app is not in "Never save on".
   * The vault must be unlocked. True when something was written. Throws when it can't be saved.
   */
  fun save(login: TypedLogin): Boolean {
    val vault = PassHost.vault()
    if (NeverSave.covers(login.caller, vault.settings().content)) return false
    val items = unlockedItems()
    when (val decision = FillPlanner.decideSave(login.caller, items, login.username, login.password)) {
      SaveDecision.None -> return false
      is SaveDecision.New -> {
        val vaultId = PassHost.cache().load()?.vaults?.firstOrNull()?.id ?: error("No vault to save in")
        vault.createItem(vaultId, FillPlanner.newLogin(login.caller, decision.username, decision.password))
      }
      is SaveDecision.ChangePassword -> {
        val item = items.firstOrNull { it.id == decision.itemId } ?: error("The login is gone")
        val content = item.content as? LoginContent ?: error("The item is no login")
        val next = content.copy(username = decision.username, password = decision.password)
        vault.updateItem(item, next)
      }
    }
    return true
  }

  /** How many suggestions the keyboard's strip takes: none below Android 11, or without a request. */
  private fun inlineMax(target: AutofillTarget): Int {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return 0
    return target.inline?.maxSuggestionCount ?: 0
  }

  /** The inline presentation of the dataset at [position] of the strip, reading [label]. */
  private fun inlineOf(context: Context, target: AutofillTarget, position: Int, planned: PlannedDataset, label: String?): InlinePresentation? {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return null
    val request = target.inline ?: return null
    return when (planned.title) {
      is DatasetTitle.Item -> InlinePresentations.of(
        context, request, position, label.orEmpty().ifBlank { context.getString(R.string.pass_autofill_untitled) },
        if (planned.title.kind == ItemKind.LOGIN) R.drawable.pass_autofill_key else R.drawable.pass_autofill_mark,
      )
      is DatasetTitle.OtherItems -> InlinePresentations.of(context, request, position, context.getString(R.string.pass_autofill_more))
      DatasetTitle.StrongPassword -> InlinePresentations.of(context, request, position, context.getString(R.string.pass_autofill_strong))
    }
  }

  private fun datasetOf(context: Context, target: AutofillTarget, planned: PlannedDataset, inline: InlinePresentation?, locked: Boolean): Dataset {
    val presentation = when (val title = planned.title) {
      is DatasetTitle.Item -> presentation(context, title.title.ifBlank { context.getString(R.string.pass_autofill_untitled) }, title.username)
      is DatasetTitle.OtherItems -> presentation(context, context.getString(R.string.pass_autofill_open))
      DatasetTitle.StrongPassword -> presentation(context, context.getString(R.string.pass_autofill_strong))
    }
    val builder = Dataset.Builder(presentation)
    // The inline presentation goes on every field of the dataset: the system reads the one of the focused field.
    for ((index, value) in planned.values) {
      val autofill = value?.let { AutofillValue.forText(it) }
      if (inline != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
        builder.setValue(target.ids[index], autofill, presentation, inline)
      } else {
        builder.setValue(target.ids[index], autofill, presentation)
      }
    }
    when (val title = planned.title) {
      is DatasetTitle.OtherItems -> {
        // The picker's entry: it opens the Pass app, and its answer is this dataset with the chosen item's values.
        val extras = FlowCodec.encode(PickRequest(pickKindOf(title.kind), PickPurpose.FILL, target.caller))
        builder.setAuthentication(PassIntents.autofillSender(context, ACTION_PICK, extras, target))
      }
      // A locked item: its own authentication answers this dataset (ItemAuthActivity), with the same values.
      is DatasetTitle.Item -> if (locked) {
        builder.setAuthentication(PassIntents.itemAuthSender(context, title.itemId, pickKindOf(title.kind), target))
      }
      DatasetTitle.StrongPassword -> builder.setAuthentication(
        PassIntents.autofillSender(context, PassFlows.ACTION_GENERATE, FlowCodec.encodeCaller(target.caller), target),
      )
    }
    if (inline != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) builder.setInlinePresentation(inline)
    return builder.build()
  }

  private fun saveInfoOf(target: AutofillTarget): SaveInfo? {
    val password = FillPlanner.savedPasswordField(target.fields) ?: return null
    val username = target.fields.firstOrNull { it.index != password.index && (Hint.USERNAME in it.hints || Hint.EMAIL in it.hints) }
    val builder = SaveInfo.Builder(SaveInfo.SAVE_DATA_TYPE_PASSWORD, arrayOf<AutofillId>(target.ids[password.index]))
    if (username != null) builder.setOptionalIds(arrayOf<AutofillId>(target.ids[username.index]))
    return builder.build()
  }

  private fun pickKindOf(kind: ItemKind): PickKind = when (kind) {
    ItemKind.LOGIN -> PickKind.LOGIN
    ItemKind.CARD -> PickKind.CARD
    ItemKind.IDENTITY -> PickKind.IDENTITY
  }

  /** The presentation of an entry of Android's list: its title, and the username under it. */
  fun presentation(context: Context, text: CharSequence, detail: CharSequence = ""): RemoteViews =
    RemoteViews(context.packageName, R.layout.pass_autofill_item).apply {
      setTextViewText(R.id.pass_autofill_text, text)
      setTextViewText(R.id.pass_autofill_detail, detail)
      setViewVisibility(R.id.pass_autofill_detail, if (detail.isEmpty()) View.GONE else View.VISIBLE)
    }
}
