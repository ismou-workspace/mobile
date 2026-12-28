package net.ismou.pass.vault.clipboard

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ClipboardPolicyTest {
  @Test
  fun whatWasCopiedIsClearedAndWhatReplacedItIsLeft() {
    assertTrue(ClipboardPolicy.shouldClear(current = "s3cret", copied = "s3cret", readable = true))
    assertFalse(ClipboardPolicy.shouldClear(current = "shopping list", copied = "s3cret", readable = true))
  }

  @Test
  fun anUnreadableClipboardIsClearedWithoutLooking() {
    assertTrue(ClipboardPolicy.shouldClear(current = null, copied = "s3cret", readable = false))
  }
}
