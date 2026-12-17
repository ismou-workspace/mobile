package net.ismou.pass.autofill

/**
 * Which datasets of a page the keyboard's suggestion strip shows (inline), within the [max] suggestions
 * the keyboard asks for. The items come first, in the planner's order; the picker's entry ("Open Ismou
 * Pass", the first kind's) takes the last slot, so the strip always leads to every item. With one slot,
 * an item; with no item, the picker's entry alone. Datasets not chosen stay in the popup.
 *
 * Plain Kotlin on the datasets' indexes: no Android type, so the rule is tested on the JVM.
 */
object InlineSelection {
  /** The indexes of [datasets] that take an inline presentation, at most [max], in the order to show them. */
  fun choose(datasets: List<PlannedDataset>, max: Int): List<Int> {
    if (max <= 0) return emptyList()
    val items = datasets.indices.filter { datasets[it].title is DatasetTitle.Item }
    val open = datasets.indices.firstOrNull { datasets[it].title is DatasetTitle.OtherItems }
    return when {
      open == null -> items.take(max)
      items.isEmpty() -> listOf(open)
      max == 1 -> items.take(1)
      else -> items.take(max - 1) + open
    }
  }
}
