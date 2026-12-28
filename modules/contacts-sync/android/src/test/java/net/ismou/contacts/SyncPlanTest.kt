package net.ismou.contacts

import org.junit.Assert.assertEquals
import org.junit.Test

class SyncPlanTest {
  private val synced =
    RowState(
      isNew = false,
      deleted = false,
      dirty = false,
      dataChanged = false,
      starred = false,
      syncedFavorite = false,
      writable = true,
    )

  @Test
  fun aContactNothingTouchedIsLeftAlone() {
    assertEquals(emptyList<PushStep>(), pushSteps(synced))
  }

  @Test
  fun aStarIsTheStarOperationNeverAnUpdate() {
    assertEquals(listOf(PushStep.Star), pushSteps(synced.copy(starred = true)))
    assertEquals(
      listOf(PushStep.Star, PushStep.Photo, PushStep.Clean),
      pushSteps(synced.copy(starred = true, dirty = true)),
    )
  }

  @Test
  fun aContactOnlyViewedCanBeAFavorite() {
    assertEquals(
      listOf(PushStep.Star, PushStep.Clean),
      pushSteps(synced.copy(writable = false, dirty = true, starred = true)),
    )
  }

  @Test
  fun aChangeToAContactOnlyViewedIsUndone() {
    assertEquals(listOf(PushStep.Revert), pushSteps(synced.copy(writable = false, dirty = true, dataChanged = true)))
    assertEquals(listOf(PushStep.Revert), pushSteps(synced.copy(writable = false, dirty = true, deleted = true)))
  }

  @Test
  fun changesGoUpOnAWritableContact() {
    assertEquals(listOf(PushStep.Update, PushStep.Photo), pushSteps(synced.copy(dirty = true, dataChanged = true)))
    assertEquals(listOf(PushStep.Delete), pushSteps(synced.copy(dirty = true, deleted = true)))
  }

  @Test
  fun aContactMadeOnThePhoneIsCreatedThenStarred() {
    val new = synced.copy(isNew = true, dirty = true)
    assertEquals(listOf(PushStep.Create, PushStep.Photo), pushSteps(new))
    assertEquals(listOf(PushStep.Create, PushStep.Star, PushStep.Photo), pushSteps(new.copy(starred = true)))
    assertEquals(listOf(PushStep.Remove), pushSteps(new.copy(deleted = true)))
  }

  @Test
  fun theMarkIsReadBack() {
    val mark = SyncMark(favorite = true, hash = "abc")
    assertEquals(mark, SyncMark.decode(mark.encode()))
    assertEquals(SyncMark(favorite = false, hash = ""), SyncMark.decode(null))
  }
}
