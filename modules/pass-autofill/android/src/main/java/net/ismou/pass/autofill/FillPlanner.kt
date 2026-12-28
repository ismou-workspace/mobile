package net.ismou.pass.autofill

import net.ismou.pass.vault.match.Matching
import net.ismou.pass.vault.model.CardContent
import net.ismou.pass.vault.model.Common
import net.ismou.pass.vault.model.DecryptedItem
import net.ismou.pass.vault.model.IdentityContent
import net.ismou.pass.vault.model.ItemContent
import net.ismou.pass.vault.model.ItemType
import net.ismou.pass.vault.model.LoginContent
import net.ismou.pass.vault.model.SiteTargets

/** What a field of the page asks for: its autofill hint, or a password input type (as [PASSWORD]). */
enum class Hint {
  USERNAME, EMAIL, PASSWORD, ONE_TIME_CODE,
  /** A password being chosen (sign-up, change): always with [PASSWORD], and never filled from a saved login. */
  NEW_PASSWORD,
  CARD_NUMBER, CARD_HOLDER, CARD_EXPIRY_DATE, CARD_EXPIRY_MONTH, CARD_EXPIRY_YEAR, CARD_CODE,
  NAME, GIVEN_NAME, FAMILY_NAME, PHONE, COMPANY, ADDRESS, POSTAL_CODE, CITY, STATE, COUNTRY,
}

/** A field of the page: its [index] in the request's field list (the glue maps it to an AutofillId), and its hints. */
data class FieldInfo(val index: Int, val hints: Set<Hint>)

/** The kind of item a field takes its value from. */
enum class ItemKind { LOGIN, CARD, IDENTITY }

/** What a dataset is labelled with: an item, or the entry that opens the picker for the kind. */
sealed interface DatasetTitle {
  data class Item(val itemId: String, val title: String, val kind: ItemKind, val username: String = "") : DatasetTitle
  data class OtherItems(val kind: ItemKind) : DatasetTitle

  /** "Use a strong password": the app makes one with the account's generator. */
  object StrongPassword : DatasetTitle
}

/** A dataset: the value of each field it fills, by field index. A `null` value is a placeholder (the picker's entry). */
data class PlannedDataset(val title: DatasetTitle, val values: Map<Int, String?>)

sealed interface FillPlan {
  /** Nothing on the page is something Pass fills. */
  object Nothing : FillPlan

  /** The vault is locked: one authentication entry, for [fieldIndexes], unlocks it. */
  data class Locked(val fieldIndexes: List<Int>, val kinds: Set<ItemKind>) : FillPlan

  /** The datasets to offer, with the item entries first and the picker's entry after each kind's. */
  data class Unlocked(val datasets: List<PlannedDataset>, val kinds: Set<ItemKind>) : FillPlan

  /**
   * The vault is locked and the suggestion index is on: the datasets of the page's items, with their ids and no
   * values. Each item opens its own authentication (`ItemAuthActivity`); the picker's entry opens the app as before.
   */
  data class LockedItems(val datasets: List<PlannedDataset>, val kinds: Set<ItemKind>) : FillPlan
}

/** What a save decides: nothing, a new login, or a new password for an existing one. */
sealed interface SaveDecision {
  object None : SaveDecision
  data class New(val username: String, val password: String) : SaveDecision
  data class ChangePassword(val itemId: String, val username: String, val password: String) : SaveDecision
}

/** The fill and save rules, as plain functions of plain data: no Android type reaches them. */
object FillPlanner {
  /** At most this many items of one kind are offered on a page: the list has to stay usable. */
  const val MAX_ITEMS_PER_KIND = 10

  /** The kind of item a field takes its value from, `null` when Pass fills nothing in it. */
  fun kindOf(field: FieldInfo, hasPassword: Boolean): ItemKind? {
    val hints = field.hints
    return when {
      hints.any { it.name.startsWith("CARD_") } -> ItemKind.CARD
      Hint.PASSWORD in hints || Hint.USERNAME in hints -> ItemKind.LOGIN
      // An email field is the login's when the page also asks for a password; otherwise it is an identity's.
      Hint.EMAIL in hints -> if (hasPassword) ItemKind.LOGIN else ItemKind.IDENTITY
      hints.any { it in IDENTITY_HINTS } -> ItemKind.IDENTITY
      else -> null
    }
  }

  /**
   * The plan for a page's fields: the datasets from [items] of each kind the page asks for. A login
   * dataset comes only from a login; a card or identity only from a card or an identity. With
   * [locked] the plan is one authentication entry and no item is read.
   */
  fun plan(fields: List<FieldInfo>, caller: Caller, items: List<DecryptedItem>, locked: Boolean): FillPlan {
    val byKind = byKindOf(fields)
    if (byKind.isEmpty()) return FillPlan.Nothing
    val kinds = byKind.keys.toSet()
    if (locked) return FillPlan.Locked(byKind.values.flatten().map { it.index }.sorted(), kinds)

    val datasets = mutableListOf<PlannedDataset>()
    for (kind in ItemKind.entries) {
      val kindFields = byKind[kind] ?: continue
      val newPasswords = kindFields.filter { Hint.NEW_PASSWORD in it.hints }
      if (newPasswords.isNotEmpty()) {
        datasets += PlannedDataset(DatasetTitle.StrongPassword, newPasswords.associate { it.index to null })
      }
      for (item in candidates(kind, caller, items).take(MAX_ITEMS_PER_KIND)) {
        val values = valuesOf(item.content, kindFields)
        if (values.isNotEmpty()) {
          datasets += PlannedDataset(DatasetTitle.Item(item.id, item.title, kind, item.username), values)
        }
      }
      datasets += PlannedDataset(DatasetTitle.OtherItems(kind), kindFields.associate { it.index to null })
    }
    return FillPlan.Unlocked(datasets, kinds)
  }

  /**
   * The plan while the vault is locked, from the suggestion [index]: the same candidates as [plan] (the same
   * rules, on the same fields), but no value is read: each item is a dataset with its id and placeholders.
   * Without an item for the page, the plan is the single unlock entry ([FillPlan.Locked]).
   */
  fun planLocked(fields: List<FieldInfo>, caller: Caller, index: List<SiteTargets>): FillPlan {
    val byKind = byKindOf(fields)
    if (byKind.isEmpty()) return FillPlan.Nothing
    val kinds = byKind.keys.toSet()
    val datasets = mutableListOf<PlannedDataset>()
    for (kind in ItemKind.entries) {
      val kindFields = byKind[kind] ?: continue
      for (item in candidates(kind, caller, index).take(MAX_ITEMS_PER_KIND)) {
        datasets += PlannedDataset(DatasetTitle.Item(item.id, item.title, kind, item.username), kindFields.associate { it.index to null })
      }
      datasets += PlannedDataset(DatasetTitle.OtherItems(kind), kindFields.associate { it.index to null })
    }
    if (datasets.none { it.title is DatasetTitle.Item }) {
      return FillPlan.Locked(byKind.values.flatten().map { it.index }.sorted(), kinds)
    }
    return FillPlan.LockedItems(datasets, kinds)
  }

  /** The fields grouped by the kind of item they take their values from (fields of no kind are left out). */
  private fun byKindOf(fields: List<FieldInfo>): Map<ItemKind, List<FieldInfo>> {
    val hasPassword = fields.any { Hint.PASSWORD in it.hints }
    val byKind = LinkedHashMap<ItemKind, MutableList<FieldInfo>>()
    for (field in fields) {
      val kind = kindOf(field, hasPassword) ?: continue
      byKind.getOrPut(kind) { mutableListOf() }.add(field)
    }
    byKind[ItemKind.LOGIN]?.let { login -> byKind[ItemKind.LOGIN] = loginFields(login).toMutableList() }
    return byKind
  }

  /** The values one item gives [fields] (only the fields its kind fills), by field index; empty values are left out. */
  fun valuesFor(item: DecryptedItem, fields: List<FieldInfo>): Map<Int, String> = valuesOf(item.content, fields)

  /** The decrypted items a kind of field can be filled from, in the vault's order, trash left out. */
  fun <T : SiteTargets> candidates(kind: ItemKind, caller: Caller, items: List<T>): List<T> = when (kind) {
    ItemKind.LOGIN -> Matching.rankLogins(items, caller.page).map { it.item }
    ItemKind.CARD -> items.filter { !it.isTrashed && it.kind == ItemType.CARD }
    ItemKind.IDENTITY -> items.filter { !it.isTrashed && it.kind == ItemType.IDENTITY }
  }

  /**
   * What a save of the page's [username] and [password] is: nothing when the caller's login already
   * has that password, a new password for the login with the same username, else a new login.
   */
  fun decideSave(caller: Caller, items: List<DecryptedItem>, username: String, password: String): SaveDecision {
    if (password.isEmpty()) return SaveDecision.None
    val name = username.trim()
    val sameAccount = Matching.rankLogins(items, caller.page)
      .map { it.item }
      .filter { loginOf(it)?.username?.trim() == name }
    if (sameAccount.any { loginOf(it)?.password == password }) return SaveDecision.None
    val first = sameAccount.firstOrNull() ?: return SaveDecision.New(name, password)
    return SaveDecision.ChangePassword(first.id, name, password)
  }

  /** The login a save of [username] and [password] creates for [caller]: its address and title are the caller's. */
  fun newLogin(caller: Caller, username: String, password: String): LoginContent = LoginContent(
    common = Common(title = caller.title),
    username = username,
    password = password,
    urls = listOf(AlwaysLink.addressOf(caller)),
  )

  /** The field whose value a save keeps: the new password when the page has one, else the password. */
  fun savedPasswordField(fields: List<FieldInfo>): FieldInfo? =
    fields.firstOrNull { Hint.NEW_PASSWORD in it.hints } ?: fields.firstOrNull { Hint.PASSWORD in it.hints }

  private fun loginOf(item: DecryptedItem): LoginContent? = item.content as? LoginContent

  /**
   * A login fills one identifier: when a page has several username or email fields (a hidden duplicate, a "confirm"
   * field), only the last one before the first password field takes the username (else the first); writing the same
   * value into two fields makes a page's script reset one of them. Password fields are all kept.
   */
  fun loginFields(fields: List<FieldInfo>): List<FieldInfo> {
    fun isIdentifier(field: FieldInfo) = Hint.PASSWORD !in field.hints && (Hint.USERNAME in field.hints || Hint.EMAIL in field.hints)
    val identifiers = fields.filter(::isIdentifier)
    if (identifiers.size <= 1) return fields
    val firstPassword = fields.firstOrNull { Hint.PASSWORD in it.hints }?.index
    val keep = (if (firstPassword != null) identifiers.lastOrNull { it.index < firstPassword } else null) ?: identifiers.first()
    return fields.filter { !isIdentifier(it) || it == keep }
  }

  private fun valuesOf(content: ItemContent, allFields: List<FieldInfo>): Map<Int, String> {
    val fields = if (content is LoginContent) loginFields(allFields) else allFields
    val values = LinkedHashMap<Int, String>()
    for (field in fields) {
      if (Hint.NEW_PASSWORD in field.hints) continue
      val value = Hint.entries.filter { it in field.hints }.firstNotNullOfOrNull { valueOf(it, content) }
      if (!value.isNullOrEmpty()) values[field.index] = value
    }
    return values
  }

  private fun valueOf(hint: Hint, content: ItemContent): String? = when (content) {
    is LoginContent -> when (hint) {
      Hint.PASSWORD -> content.password
      Hint.USERNAME -> content.username.ifEmpty { content.email }
      Hint.EMAIL -> content.email.ifEmpty { content.username }
      else -> null
    }
    is CardContent -> when (hint) {
      Hint.CARD_NUMBER -> content.number
      Hint.CARD_HOLDER -> content.holder
      Hint.CARD_EXPIRY_MONTH -> content.expiryMonth
      Hint.CARD_EXPIRY_YEAR -> content.expiryYear
      // MM/YY: the form most sites take in one field.
      Hint.CARD_EXPIRY_DATE -> if (content.expiryMonth.isEmpty() || content.expiryYear.isEmpty()) {
        null
      } else {
        content.expiryMonth + "/" + content.expiryYear.takeLast(2)
      }
      Hint.CARD_CODE -> content.code
      else -> null
    }
    is IdentityContent -> when (hint) {
      Hint.NAME -> listOf(content.firstName, content.middleName, content.lastName).filter { it.isNotBlank() }.joinToString(" ")
      Hint.GIVEN_NAME -> content.firstName
      Hint.FAMILY_NAME -> content.lastName
      Hint.EMAIL -> content.email
      Hint.PHONE -> content.phone
      Hint.COMPANY -> content.company
      Hint.ADDRESS -> listOf(content.address1, content.address2).filter { it.isNotBlank() }.joinToString(", ")
      Hint.POSTAL_CODE -> content.postalCode
      Hint.CITY -> content.city
      Hint.STATE -> content.state
      Hint.COUNTRY -> content.country
      else -> null
    }
    else -> null
  }

  private val IDENTITY_HINTS = setOf(
    Hint.NAME, Hint.GIVEN_NAME, Hint.FAMILY_NAME, Hint.PHONE, Hint.COMPANY,
    Hint.ADDRESS, Hint.POSTAL_CODE, Hint.CITY, Hint.STATE, Hint.COUNTRY,
  )
}
