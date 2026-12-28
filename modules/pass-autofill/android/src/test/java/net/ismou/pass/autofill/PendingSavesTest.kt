package net.ismou.pass.autofill

import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Test

class PendingSavesTest {
  private fun login() = TypedLogin(Caller.App("com.example"), "ada", "secret")

  @Test
  fun aLoginIsTakenOnce() {
    val login = login()
    val id = PendingSaves.hold(login)
    assertSame(login, PendingSaves.take(id))
    assertNull(PendingSaves.take(id))
  }

  @Test
  fun aNewSaveReplacesTheOneBefore() {
    val first = PendingSaves.hold(login())
    val login = login()
    val second = PendingSaves.hold(login)
    assertNull(PendingSaves.take(first))
    assertSame(login, PendingSaves.take(second))
  }
}
