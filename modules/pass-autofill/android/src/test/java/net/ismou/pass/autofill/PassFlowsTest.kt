package net.ismou.pass.autofill

import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import kotlin.coroutines.Continuation
import kotlin.coroutines.EmptyCoroutineContext
import kotlin.coroutines.startCoroutine

class PassFlowsTest {
  private val request = PickRequest(PickKind.LOGIN, PickPurpose.FILL, Fixtures.web())

  @Before
  fun clean() {
    PassFlows.cancel()
    PassFlows.setListener(null)
  }

  @After
  fun tidy() {
    PassFlows.cancel()
    PassFlows.setListener(null)
  }

  /** Starts a suspending call and returns the slot its answer lands in (null while it waits). */
  private fun <T> startSuspended(block: suspend () -> T): Slot<T> {
    val slot = Slot<T>()
    block.startCoroutine(object : Continuation<T> {
      override val context = EmptyCoroutineContext
      override fun resumeWith(result: Result<T>) {
        slot.value = result.getOrThrow()
      }
    })
    return slot
  }

  private class Slot<T> {
    var value: T? = null
  }

  @Test
  fun pickWaitsUntilTheAppCompletesIt() {
    val answer = startSuspended { PassFlows.pick(request) }
    assertNull(answer.value)
    assertEquals(FlowRequest.Pick(request), PassFlows.pending())

    assertTrue(PassFlows.complete(PickResult.Chosen("l1", LinkChoice.ONCE)))
    assertEquals(PickResult.Chosen("l1", LinkChoice.ONCE), answer.value)
    assertNull(PassFlows.pending())
  }

  @Test
  fun aCancelledPickAnswersCancelled() {
    val answer = startSuspended { PassFlows.pick(request) }
    assertTrue(PassFlows.cancel())
    assertEquals(PickResult.Cancelled, answer.value)
  }

  @Test
  fun unlockAnswersUnlocked() {
    val answer = startSuspended { PassFlows.unlock() }
    assertEquals(FlowRequest.Unlock(), PassFlows.pending())
    PassFlows.complete(PickResult.Unlocked)
    assertEquals(PickResult.Unlocked, answer.value)
  }

  @Test
  fun completingWithNothingWaitingChangesNothing() {
    assertFalse(PassFlows.complete(PickResult.Cancelled))
    assertNull(PassFlows.pending())
  }

  @Test
  fun aNewFlowCancelsThePreviousOne() {
    var first: PickResult? = null
    PassFlows.start(FlowRequest.Pick(request)) { first = it }
    var second: PickResult? = null
    PassFlows.start(FlowRequest.Unlock()) { second = it }
    assertEquals(PickResult.Cancelled, first)
    assertNull(second)
    assertEquals(FlowRequest.Unlock(), PassFlows.pending())
  }

  @Test
  fun aCompletedFlowIsDeliveredOnce() {
    var calls = 0
    PassFlows.start(FlowRequest.Unlock()) { calls++ }
    PassFlows.complete(PickResult.Unlocked)
    assertFalse(PassFlows.complete(PickResult.Unlocked))
    assertEquals(1, calls)
  }

  @Test
  fun theListenerSeesEachStartAndEnd() {
    val seen = mutableListOf<FlowRequest?>()
    PassFlows.setListener { seen += it }
    PassFlows.start(FlowRequest.Unlock()) { }
    PassFlows.complete(PickResult.Cancelled)
    assertEquals(listOf<FlowRequest?>(FlowRequest.Unlock(), null), seen)
  }
}
