package net.ismou.core

import org.junit.Assert.assertEquals
import org.junit.Test

class DeviceNameTest {
  @Test
  fun `the given name, else the model, 60 characters at most`() {
    assertEquals("Léa’s phone", DeviceName.choose(" Léa’s phone ", "Pixel 9"))
    assertEquals("Pixel 9", DeviceName.choose("  ", "Pixel 9"))
    assertEquals("Pixel 9", DeviceName.choose(null, "Pixel 9"))
    assertEquals(60, DeviceName.choose("x".repeat(90), "Pixel 9").length)
  }
}
