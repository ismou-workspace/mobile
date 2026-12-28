package net.ismou.pass.autofill

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class FlowCodecTest {
  @Test
  fun aWebPickRoundTrips() {
    val request = PickRequest(PickKind.PASSKEY, PickPurpose.SAVE_PASSKEY, Fixtures.web("login.example.com"), rpId = "example.com")
    val extras = FlowCodec.encode(request)
    assertEquals(FlowRequest.Pick(request), FlowCodec.decode(PassFlows.ACTION_PICK, extras))
  }

  @Test
  fun anAppPickRoundTrips() {
    val request = PickRequest(PickKind.LOGIN, PickPurpose.FILL, Caller.App("com.example.bank"))
    val extras = FlowCodec.encode(request)
    assertEquals("com.example.bank", extras[FlowCodec.EXTRA_CALLER_PACKAGE])
    assertNull(extras[FlowCodec.EXTRA_WEB_HOST])
    assertEquals(FlowRequest.Pick(request), FlowCodec.decode(PassFlows.ACTION_PICK, extras))
  }

  @Test
  fun unlockNeedsOnlyItsAction() {
    assertEquals(FlowRequest.Unlock(), FlowCodec.decode(PassFlows.ACTION_UNLOCK, emptyMap()))
  }

  @Test
  fun aPickWithoutAKindOrACallerIsNothing() {
    assertNull(FlowCodec.decode(PassFlows.ACTION_PICK, mapOf(FlowCodec.EXTRA_CALLER_PACKAGE to "com.example.bank")))
    assertNull(FlowCodec.decode(PassFlows.ACTION_PICK, mapOf(FlowCodec.EXTRA_KIND to "login")))
  }

  @Test
  fun aWebOriginWithAnotherSchemeIsRefused() {
    val extras = mapOf(
      FlowCodec.EXTRA_KIND to "login",
      FlowCodec.EXTRA_CALLER_PACKAGE to "com.android.chrome",
      FlowCodec.EXTRA_WEB_SCHEME to "file",
      FlowCodec.EXTRA_WEB_HOST to "example.com",
    )
    assertNull(FlowCodec.decode(PassFlows.ACTION_PICK, extras))
  }

  @Test
  fun aPurposeIsFillUnlessItSaysOtherwise() {
    val extras = mapOf(
      FlowCodec.EXTRA_KIND to "card",
      FlowCodec.EXTRA_CALLER_PACKAGE to "com.example.bank",
    )
    assertEquals(
      FlowRequest.Pick(PickRequest(PickKind.CARD, PickPurpose.FILL, Caller.App("com.example.bank"))),
      FlowCodec.decode(PassFlows.ACTION_PICK, extras),
    )
  }

  @Test
  fun theFieldsOfAnAutofillRequestRoundTrip() {
    val fields = listOf(FieldInfo(0, setOf(Hint.USERNAME)), FieldInfo(2, setOf(Hint.PASSWORD, Hint.EMAIL)))
    val encoded = FlowCodec.encodeFields(fields)
    assertEquals(listOf("0=USERNAME", "2=EMAIL,PASSWORD"), encoded)
    assertEquals(fields, FlowCodec.decodeFields(encoded))
    assertEquals(listOf(FieldInfo(1, emptySet())), FlowCodec.decodeFields(listOf("1=", "x=PASSWORD", "3=NOPE")).take(1))
  }

  @Test
  fun anUnknownActionIsNothing() {
    assertNull(FlowCodec.decode(PassFlows.ACTION_SETTINGS, emptyMap()))
    assertNull(FlowCodec.decode(null, emptyMap()))
  }
}
