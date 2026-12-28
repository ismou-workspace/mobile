package net.ismou.contacts

import org.junit.Assert.assertEquals
import org.junit.Test

class PhotoPlanTest {
  @Test
  fun `a photo unchanged since the last sync is left alone`() {
    assertEquals(PhotoPush.Nothing, photoPush("abc", "abc"))
    assertEquals(PhotoPush.Nothing, photoPush(null, null))
  }

  @Test
  fun `a new or changed photo goes up`() {
    assertEquals(PhotoPush.Upload, photoPush("abc", null))
    assertEquals(PhotoPush.Upload, photoPush("def", "abc"))
  }

  @Test
  fun `a photo removed on the phone is removed at the core`() {
    assertEquals(PhotoPush.Remove, photoPush(null, "abc"))
  }

  @Test
  fun `the core's photo comes down when it is not the one on the phone`() {
    assertEquals(PhotoPull.Download, photoPull("file-2", null))
    assertEquals(PhotoPull.Download, photoPull("file-2", "file-1"))
    assertEquals(PhotoPull.Nothing, photoPull("file-1", "file-1"))
  }

  @Test
  fun `a generated face removes only the photo we put on the phone`() {
    assertEquals(PhotoPull.Clear, photoPull(null, "file-1"))
    assertEquals(PhotoPull.Nothing, photoPull(null, null))
  }

  @Test
  fun `a photo is fitted on its longest side and never enlarged`() {
    assertEquals(512 to 256, fittedSize(512, 256, 1024))
    assertEquals(1024 to 512, fittedSize(4000, 2000, 1024))
    assertEquals(512 to 1024, fittedSize(2000, 4000, 1024))
    assertEquals(1024 to 1, fittedSize(5000, 1, 1024))
  }

  @Test
  fun `the hash is the sha-256 in hex`() {
    assertEquals("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", sha256Hex("abc".toByteArray()))
  }
}
