package net.ismou.pass.autofill

/**
 * What a chip of the keyboard's strip reads for each item of [datasets]: a login's username, its title when
 * it has none or when several items share it. Never a password. `null` for an entry that is no item.
 */
object ChipLabels {
  fun of(datasets: List<PlannedDataset>): List<String?> {
    val shared = datasets.mapNotNull { it.title as? DatasetTitle.Item }
      .groupingBy { it.username }
      .eachCount()
    return datasets.map { dataset ->
      val item = dataset.title as? DatasetTitle.Item ?: return@map null
      if (item.username.isNotBlank() && shared[item.username] == 1) item.username else item.title
    }
  }
}
