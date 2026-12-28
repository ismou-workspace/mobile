package net.ismou.pass.vault.icons

import net.ismou.pass.vault.api.BinaryReply
import net.ismou.pass.vault.api.PassApi
import net.ismou.pass.vault.api.PassTransport
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

/** Answers the icon route from a function of the path, and records the paths asked. */
private class IconTransport(private val answer: (String) -> BinaryReply) : PassTransport {
  val paths = mutableListOf<String>()

  override fun send(method: String, path: String, bearer: String, body: String?) =
    throw UnsupportedOperationException("Only the icon route is used here.")

  override fun sendBinary(method: String, path: String, bearer: String): BinaryReply {
    paths += path
    return answer(path)
  }
}

class SiteIconStoreTest {
  @get:Rule
  val folder = TemporaryFolder()

  private val day = 24L * 60 * 60 * 1000
  private val hour = 60L * 60 * 1000
  private val minute = 60L * 1000
  private var now = 1_800_000_000_000L

  private fun store(transport: IconTransport): SiteIconStore =
    SiteIconStore(folder.newFolder("icons"), PassApi(transport) { "token" }, { now })

  private val png = byteArrayOf(1, 2, 3, 4)

  @Test
  fun aFoundIconIsCachedAWeek() {
    val transport = IconTransport { BinaryReply(200, png) }
    val store = store(transport).apply { setAllowed(true) }

    store.prefetch(listOf("example.com"))
    assertArrayEquals(png, store.get("example.com")!!.readBytes())
    store.prefetch(listOf("example.com"))
    assertEquals(listOf("/api/site-icons/example.com"), transport.paths)

    now += 6 * day
    assertTrue(store.get("example.com") != null)
    now += 2 * day
    assertNull(store.get("example.com"))
    store.prefetch(listOf("example.com"))
    assertEquals(2, transport.paths.size)
  }

  @Test
  fun aSiteWithoutAnIconIsAskedAgainAfterSixHours() {
    val transport = IconTransport { BinaryReply(404, ByteArray(0)) }
    val store = store(transport).apply { setAllowed(true) }

    store.prefetch(listOf("example.com"))
    assertNull(store.get("example.com"))
    store.prefetch(listOf("example.com"))
    assertEquals(1, transport.paths.size)

    now += 6 * hour
    store.prefetch(listOf("example.com"))
    assertEquals(2, transport.paths.size)
  }

  @Test
  fun aSiteNotReachedIsAskedAgainAfterTwoMinutes() {
    val transport = IconTransport { BinaryReply(503, ByteArray(0)) }
    val store = store(transport).apply { setAllowed(true) }

    store.prefetch(listOf("example.com"))
    store.prefetch(listOf("example.com"))
    assertEquals(1, transport.paths.size)

    now += 2 * minute
    store.prefetch(listOf("example.com"))
    assertEquals(2, transport.paths.size)
  }

  @Test
  fun nothingIsFetchedWhileTheSettingIsOff() {
    val transport = IconTransport { BinaryReply(200, png) }
    val store = store(transport)

    store.prefetch(listOf("example.com"))
    assertFalse(store.isAllowed)
    assertNull(store.get("example.com"))
    assertTrue(transport.paths.isEmpty())
  }

  @Test
  fun turningTheSettingOffClearsEveryIcon() {
    val transport = IconTransport { BinaryReply(200, png) }
    val store = store(transport).apply { setAllowed(true) }
    store.prefetch(listOf("example.com"))

    store.setAllowed(false)
    assertFalse(store.isAllowed)
    assertNull(store.get("example.com"))
    assertTrue(folder.root.resolve("icons").listFiles()!!.isEmpty())
  }

  @Test
  fun onlyPublicHostNamesAreAsked() {
    val transport = IconTransport { BinaryReply(200, png) }
    val store = store(transport).apply { setAllowed(true) }

    store.prefetch(listOf("localhost", "192.168.1.1", "a b.com", "EXAMPLE.com"))
    assertTrue(transport.paths.isEmpty())
    assertNull(store.get("localhost"))
  }

  @Test
  fun anIconOverTheCapIsNotKept() {
    val transport = IconTransport { BinaryReply(200, ByteArray(SiteIconStore.ICON_MAX_BYTES + 1)) }
    val store = store(transport).apply { setAllowed(true) }

    store.prefetch(listOf("example.com"))
    assertNull(store.get("example.com"))
    assertEquals(1, transport.paths.size)
  }
}
