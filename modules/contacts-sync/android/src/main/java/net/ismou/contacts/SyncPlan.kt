package net.ismou.contacts

/*
 * What a change of the phone becomes at Ismou, decided from facts alone (no Android, no network).
 * On the raw contact, `SYNC2` keeps what the phone and Ismou last agreed on: the favourite and a
 * hash of the contact's data. Android marks a contact changed for more than its data, so the hash
 * says whether there is anything to update: a contact only viewed takes a star, never an update.
 */

/** The favourite and the data's hash as last synced. */
internal data class SyncMark(val favorite: Boolean, val hash: String) {
  fun encode() = "${if (favorite) 1 else 0}:$hash"

  companion object {
    fun decode(stored: String?) = SyncMark(stored?.startsWith("1:") == true, stored?.substringAfter(':', "").orEmpty())
  }
}

internal enum class PushStep {
  /** Removed from the phone only: Ismou never had it. */
  Remove,

  /** Deleted at Ismou. */
  Delete,

  /** New at Ismou. */
  Create,

  /** Its data goes up. */
  Update,

  /** The account may only view it: Ismou's version comes back. */
  Revert,

  /** The reader's own favourite, on what they can only view too. */
  Star,

  /** Its photo goes up if it changed. */
  Photo,

  /** Nothing of its data changed: no longer marked so. */
  Clean,
}

/** [dataChanged] only means something for a [dirty] contact Ismou already has. */
internal data class RowState(
  val isNew: Boolean,
  val deleted: Boolean,
  val dirty: Boolean,
  val dataChanged: Boolean,
  val starred: Boolean,
  val syncedFavorite: Boolean,
  val writable: Boolean,
)

internal fun pushSteps(row: RowState): List<PushStep> {
  if (row.deleted) {
    return listOf(
      when {
        row.isNew -> PushStep.Remove
        row.writable -> PushStep.Delete
        else -> PushStep.Revert
      },
    )
  }
  if (row.isNew) {
    if (!row.dirty) return emptyList()
    return listOfNotNull(PushStep.Create, PushStep.Star.takeIf { row.starred }, PushStep.Photo)
  }
  val data = if (row.dirty && row.dataChanged) (if (row.writable) PushStep.Update else PushStep.Revert) else null
  return listOfNotNull(
    data,
    PushStep.Star.takeIf { row.starred != row.syncedFavorite },
    PushStep.Photo.takeIf { row.dirty && row.writable },
    PushStep.Clean.takeIf { row.dirty && data == null },
  )
}
