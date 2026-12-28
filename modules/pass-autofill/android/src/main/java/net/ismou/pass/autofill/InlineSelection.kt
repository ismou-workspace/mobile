package net.ismou.pass.autofill

/**
 * Which datasets of a page the keyboard's suggestion strip shows (inline), within the [max] suggestions
 * the keyboard asks for. The strip takes as many items as it has slots, in the planner's order. The picker's
 * entry ("Open Ismou Pass", the first kind's) shows only when it is needed: alone when no item matches, or in
 * the last slot when there are more items than slots (so the strip still leads to every item). "Use a strong
 * password" comes first. The datasets
 * not chosen are not sent with an inline request (the popup is the fallback without a strip).
 *
 * Plain Kotlin on the datasets' indexes: no Android type, so the rule is tested on the JVM.
 */
object InlineSelection {
  /** The indexes of [datasets] that take an inline presentation, at most [max], in the order to show them. */
  fun choose(datasets: List<PlannedDataset>, max: Int): List<Int> {
    if (max <= 0) return emptyList()
    val strong = datasets.indices.filter { datasets[it].title is DatasetTitle.StrongPassword }.take(1)
    return strong + chooseRest(datasets, max - strong.size)
  }

  private fun chooseRest(datasets: List<PlannedDataset>, max: Int): List<Int> {
    if (max <= 0) return emptyList()
    val items = datasets.indices.filter { datasets[it].title is DatasetTitle.Item }
    val open = datasets.indices.firstOrNull { datasets[it].title is DatasetTitle.OtherItems }
    return when {
      items.isEmpty() -> listOfNotNull(open)
      items.size <= max -> items
      open == null -> items.take(max)
      max == 1 -> items.take(1)
      else -> items.take(max - 1) + open
    }
  }
}
