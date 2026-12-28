package net.ismou.contacts

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class PhoneSyncReportTest {
  @Test
  fun theStateSaysWhatStopsTheSyncFirst() {
    assertEquals("blocked", syncState(allowed = false, enabled = false, failed = true))
    assertEquals("off", syncState(allowed = true, enabled = false, failed = true))
    assertEquals("failed", syncState(allowed = true, enabled = true, failed = true))
    assertEquals("on", syncState(allowed = true, enabled = true, failed = false))
  }

  @Test
  fun theReportWritesInstantsAndNulls() {
    val report = syncReport("Pixel", "on", count = 3, lastSyncAt = 0, nextAttemptAt = null)
    assertEquals("Pixel", report.getString("name"))
    assertEquals(3, report.getInt("count"))
    assertEquals("1970-01-01T00:00:00.000Z", report.getString("lastSyncAt"))
    assertTrue(report.has("nextAttemptAt") && report.isNull("nextAttemptAt"))
    assertEquals(JSONObject.NULL, syncReport("Pixel", "off", null, null, null).get("count"))
  }
}
