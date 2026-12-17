package net.ismou.pass.autofill

import net.ismou.pass.vault.cache.IndexedItem
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * A locked plan and an unlocked one are the same rules: the index offers the same items for a page as the
 * vault does, and the locked datasets carry no value.
 */
class LockedPlanTest {
  private val loginFields = listOf(FieldInfo(0, setOf(Hint.USERNAME)), FieldInfo(1, setOf(Hint.PASSWORD)))
  private val cardFields = listOf(FieldInfo(0, setOf(Hint.CARD_NUMBER)), FieldInfo(1, setOf(Hint.CARD_CODE)))
  private val identityFields = listOf(FieldInfo(0, setOf(Hint.GIVEN_NAME)), FieldInfo(1, setOf(Hint.EMAIL)))

  private val items = listOf(
    Fixtures.login("bank", "Bank", "https://example.com", username = "ada", password = "s3cret"),
    Fixtures.login("other", "Other", "https://other.org", username = "bob", password = "pw"),
    Fixtures.login("app", "App", "androidapp://com.example.bank", username = "ada", password = "app-pw"),
    Fixtures.login("trashed", "Trashed", "https://example.com", username = "ada", password = "old", trashed = true),
    Fixtures.card("visa", "Visa", number = "4111", code = "123"),
    Fixtures.identity("me", "Me", first = "Ada", last = "Lovelace", email = "ada@example.org"),
    Fixtures.note("note", "A note"),
  )

  private fun unlockedItemIds(plan: FillPlan): List<Pair<String, ItemKind>> {
    assertTrue("expected an unlocked plan, got $plan", plan is FillPlan.Unlocked)
    return (plan as FillPlan.Unlocked).datasets.mapNotNull { (it.title as? DatasetTitle.Item)?.let { t -> t.itemId to t.kind } }
  }

  /** The items of a locked plan; a page with none is the single unlock entry, which offers no item. */
  private fun lockedItemIds(plan: FillPlan): List<Pair<String, ItemKind>> {
    if (plan is FillPlan.Locked) return emptyList()
    assertTrue("expected a locked-items plan, got $plan", plan is FillPlan.LockedItems)
    return (plan as FillPlan.LockedItems).datasets.mapNotNull { (it.title as? DatasetTitle.Item)?.let { t -> t.itemId to t.kind } }
  }

  @Test
  fun theIndexOffersTheItemsTheVaultDoesForEveryKindOfPage() {
    val index = IndexedItem.of(items)
    val callers = listOf(Fixtures.web("example.com"), Fixtures.web("other.org"), Caller.App("com.example.bank"), Caller.App("com.example.other"))
    for (fields in listOf(loginFields, cardFields, identityFields)) {
      for (caller in callers) {
        val unlocked = unlockedItemIds(FillPlanner.plan(fields, caller, items, locked = false))
        val locked = lockedItemIds(FillPlanner.planLocked(fields, caller, index))
        assertEquals("$caller on $fields", unlocked, locked)
      }
    }
  }

  @Test
  fun aLockedDatasetCarriesNoValue() {
    val plan = FillPlanner.planLocked(loginFields, Fixtures.web(), IndexedItem.of(items)) as FillPlan.LockedItems
    for (dataset in plan.datasets) {
      assertTrue(dataset.values.values.all { it == null })
    }
  }

  @Test
  fun aTrashedItemIsNeverOffered() {
    val ids = lockedItemIds(FillPlanner.planLocked(loginFields, Fixtures.web(), IndexedItem.of(items)))
    assertTrue(ids.none { it.first == "trashed" })
  }

  @Test
  fun aPageWithNoItemIsTheSingleUnlockEntry() {
    val index = IndexedItem.of(items)
    val plan = FillPlanner.planLocked(loginFields, Fixtures.web("nowhere.net"), index)
    assertEquals(FillPlan.Locked(listOf(0, 1), setOf(ItemKind.LOGIN)), plan)
  }

  @Test
  fun anEmptyIndexIsTheSingleUnlockEntryToo() {
    assertEquals(FillPlan.Locked(listOf(0, 1), setOf(ItemKind.LOGIN)), FillPlanner.planLocked(loginFields, Fixtures.web(), emptyList()))
  }

  @Test
  fun theLockedPickerEntryIsKeptAfterTheItems() {
    val plan = FillPlanner.planLocked(loginFields, Fixtures.web(), IndexedItem.of(items)) as FillPlan.LockedItems
    assertEquals(DatasetTitle.OtherItems(ItemKind.LOGIN), plan.datasets.last().title)
  }

  @Test
  fun aLockedGetOffersThePagesLoginsAsPasswordsThenThePicker() {
    val index = IndexedItem.of(items)
    val entries = CredentialPlanner.planLockedGet(Fixtures.web(), index, wantPasswords = true)
    assertEquals(
      listOf(
        CredentialEntry.Password("bank", "Bank", "ada"),
        CredentialEntry.OpenPicker,
      ),
      entries,
    )
  }

  @Test
  fun aLockedGetWithoutLoginsOrWantingPasswordsIsTheUnlockEntry() {
    val index = IndexedItem.of(items)
    assertEquals(listOf(CredentialEntry.Authenticate), CredentialPlanner.planLockedGet(Fixtures.web("nowhere.net"), index, wantPasswords = true))
    assertEquals(listOf(CredentialEntry.Authenticate), CredentialPlanner.planLockedGet(Fixtures.web(), index, wantPasswords = false))
  }
}
