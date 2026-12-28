package net.ismou.pass.vault.clipboard

/** Whether a copied secret still has to be cleared from the clipboard when its time is up. */
object ClipboardPolicy {
  const val CLEAR_AFTER_MS = 30_000L

  /**
   * [current] is what the clipboard holds, read only while the app is in front: from Android 10 an app in the
   * background can't read it, so it is cleared without looking.
   */
  fun shouldClear(current: String?, copied: String, readable: Boolean): Boolean = !readable || current == copied
}
