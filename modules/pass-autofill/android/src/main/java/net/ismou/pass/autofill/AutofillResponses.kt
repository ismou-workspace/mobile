package net.ismou.pass.autofill

import android.app.assist.AssistStructure
import android.content.Context
import android.service.autofill.Dataset
import android.service.autofill.FillResponse
import android.service.autofill.SaveInfo
import android.view.autofill.AutofillId
import android.view.autofill.AutofillValue
import android.widget.RemoteViews
import net.ismou.pass.vault.model.DecryptedItem
import net.ismou.pass.vault.model.LoginContent

/** Builds the autofill responses: the datasets of a page, the unlock entry, and the save of what was typed. */
internal object AutofillResponses {
  private const val ACTION_PICK = PassFlows.ACTION_PICK
  private const val ACTION_UNLOCK = PassFlows.ACTION_UNLOCK

  /** The response to a fill request. Null when the page has nothing Pass fills. Never reads the items while locked. */
  fun fill(context: Context, structure: AssistStructure): FillResponse? {
    if (!PassAccount.ensureInstalled(context)) return null
    val page = StructureReader.read(context, structure)
    if (page.fields.isEmpty()) return null
    val unlocked = PassHost.tryRestoreKey()
    val plan = FillPlanner.plan(page.fields, page.caller, if (unlocked) unlockedItems() else emptyList(), locked = !unlocked)
    return responseFor(context, page.target(), plan)
  }

  /** The response for a plan against [target]: the unlock entry when locked, else the datasets (and the save). */
  fun responseFor(context: Context, target: AutofillTarget, plan: FillPlan): FillResponse? {
    return when (plan) {
      FillPlan.Nothing -> null
      is FillPlan.Locked -> FillResponse.Builder()
        .setAuthentication(
          plan.fieldIndexes.map { target.ids[it] }.toTypedArray(),
          PassIntents.autofillSender(context, ACTION_UNLOCK, FlowCodec.encodeCaller(target.caller), target),
          presentation(context, context.getString(R.string.pass_autofill_unlock)),
        )
        .build()
      is FillPlan.Unlocked -> if (plan.datasets.isEmpty()) null else {
        val builder = FillResponse.Builder()
        for (planned in plan.datasets) builder.addDataset(datasetOf(context, target, planned))
        saveInfoOf(target)?.let { builder.setSaveInfo(it) }
        builder.build()
      }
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

  /** The items of the unlocked vault, from the cache (decrypted here: the caller checked it is unlocked). */
  fun unlockedItems(): List<DecryptedItem> =
    PassHost.vault().decryptItems(PassHost.cache().load()?.items.orEmpty()).items

  /** Saves what the person typed, when it is a password Pass does not hold yet. Nothing is saved while locked. */
  fun save(context: Context, structure: AssistStructure) {
    if (!PassAccount.ensureInstalled(context)) return
    val page = StructureReader.read(context, structure)
    val passwordField = page.fields.firstOrNull { Hint.PASSWORD in it.hints } ?: return
    val password = page.typed[passwordField.index].orEmpty()
    val username = page.fields.firstOrNull { it.index != passwordField.index && (Hint.USERNAME in it.hints || Hint.EMAIL in it.hints) }
      ?.let { page.typed[it.index] }
      .orEmpty()
    if (!PassHost.tryRestoreKey()) return
    val vault = PassHost.vault()
    val items = unlockedItems()
    when (val decision = FillPlanner.decideSave(page.caller, items, username, password)) {
      SaveDecision.None -> Unit
      is SaveDecision.New -> {
        val vaultId = PassHost.cache().load()?.vaults?.firstOrNull()?.id ?: return
        vault.createItem(vaultId, FillPlanner.newLogin(page.caller, decision.username, decision.password))
      }
      is SaveDecision.ChangePassword -> {
        val item = items.firstOrNull { it.id == decision.itemId } ?: return
        val login = item.content as? LoginContent ?: return
        val next = login.copy(username = decision.username, password = decision.password)
        vault.updateItem(item, next)
      }
    }
  }

  private fun datasetOf(context: Context, target: AutofillTarget, planned: PlannedDataset): Dataset {
    val label = when (val title = planned.title) {
      is DatasetTitle.Item -> title.title.ifBlank { context.getString(R.string.pass_autofill_untitled) }
      is DatasetTitle.OtherItems -> context.getString(R.string.pass_autofill_other_items)
    }
    val presentation = presentation(context, label)
    val builder = Dataset.Builder(presentation)
    for ((index, value) in planned.values) {
      builder.setValue(target.ids[index], value?.let { AutofillValue.forText(it) }, presentation)
    }
    val title = planned.title
    if (title is DatasetTitle.OtherItems) {
      // The picker's entry: it opens the Pass app, and its answer is this dataset with the chosen item's values.
      val extras = FlowCodec.encode(PickRequest(pickKindOf(title.kind), PickPurpose.FILL, target.caller))
      builder.setAuthentication(PassIntents.autofillSender(context, ACTION_PICK, extras, target))
    }
    return builder.build()
  }

  private fun saveInfoOf(target: AutofillTarget): SaveInfo? {
    val password = target.fields.firstOrNull { Hint.PASSWORD in it.hints } ?: return null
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

  /** The presentation of an entry: one line of text, in the Pass app's layout. */
  fun presentation(context: Context, text: CharSequence): RemoteViews =
    RemoteViews(context.packageName, R.layout.pass_autofill_item).apply {
      setTextViewText(R.id.pass_autofill_text, text)
    }
}
