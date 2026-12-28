package net.ismou.pass.autofill

import org.junit.Assert.assertEquals
import org.junit.Test

class ChipLabelsTest {
  private fun item(title: String, username: String) =
    PlannedDataset(DatasetTitle.Item(title, title, ItemKind.LOGIN, username), emptyMap())

  @Test
  fun aChipReadsTheUsernameUnlessItIsSharedOrEmpty() {
    val datasets = listOf(
      item("Work", "ada"),
      item("Home", "sam"),
      item("Old", "sam"),
      item("Door", ""),
      PlannedDataset(DatasetTitle.OtherItems(ItemKind.LOGIN), emptyMap()),
    )
    assertEquals(listOf("ada", "Home", "Old", "Door", null), ChipLabels.of(datasets))
  }
}
