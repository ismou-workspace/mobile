package net.ismou.notifications

/** The wait before connecting again: 5 s, doubled up to 15 minutes. */
class Backoff {
  private var wait = FIRST_MS

  fun next(): Long = wait.also { wait = minOf(wait * 2, LONGEST_MS) }

  fun reset() {
    wait = FIRST_MS
  }

  private companion object {
    const val FIRST_MS = 5_000L
    const val LONGEST_MS = 15 * 60_000L
  }
}
