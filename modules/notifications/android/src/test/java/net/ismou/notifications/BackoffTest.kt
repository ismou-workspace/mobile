package net.ismou.notifications

import org.junit.Assert.assertEquals
import org.junit.Test

class BackoffTest {
  @Test
  fun `five seconds, doubled up to a quarter of an hour`() {
    val backoff = Backoff()
    assertEquals(listOf(5_000L, 10_000L, 20_000L), List(3) { backoff.next() })
    repeat(10) { backoff.next() }
    assertEquals(900_000L, backoff.next())
    backoff.reset()
    assertEquals(5_000L, backoff.next())
  }
}
