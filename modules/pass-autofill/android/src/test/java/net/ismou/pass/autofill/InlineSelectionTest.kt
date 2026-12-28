package net.ismou.pass.autofill

import org.junit.Assert.assertEquals
import org.junit.Test

class InlineSelectionTest {
  private fun item(n: Int) = PlannedDataset(DatasetTitle.Item("id$n", "Item $n", ItemKind.LOGIN), mapOf(0 to "v$n"))
  private val open = PlannedDataset(DatasetTitle.OtherItems(ItemKind.LOGIN), mapOf(0 to null))

  @Test
  fun aKeyboardWithoutSlotsGetsNothingInline() {
    assertEquals(emptyList<Int>(), InlineSelection.choose(listOf(item(1), open), 0))
    assertEquals(emptyList<Int>(), InlineSelection.choose(listOf(item(1), open), -1))
  }

  @Test
  fun moreItemsThanSlotsTakeTheOpenEntryAsTheLastSlot() {
    val datasets = listOf(item(1), item(2), item(3), item(4), item(5), open)
    assertEquals(listOf(0, 1, 2, 5), InlineSelection.choose(datasets, 4))
  }

  @Test
  fun itemsThatFitTheStripLeaveNoOpenEntry() {
    assertEquals(listOf(0, 1, 2), InlineSelection.choose(listOf(item(1), item(2), item(3), open), 5))
    assertEquals(listOf(0, 2), InlineSelection.choose(listOf(item(1), open, item(2)), 2))
  }

  @Test
  fun oneSlotGoesToAnItemNotTheEntry() {
    assertEquals(listOf(0), InlineSelection.choose(listOf(item(1), item(2), open), 1))
  }

  @Test
  fun noItemLeavesOnlyTheOpenEntry() {
    assertEquals(listOf(0), InlineSelection.choose(listOf(open), 3))
  }

  @Test
  fun aPageWithoutAnEntryFillsWithItemsOnly() {
    assertEquals(listOf(0, 1), InlineSelection.choose(listOf(item(1), item(2), item(3)), 2))
  }
}
