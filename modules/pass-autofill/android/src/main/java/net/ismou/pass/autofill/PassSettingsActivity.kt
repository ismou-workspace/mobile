package net.ismou.pass.autofill

import android.app.Activity
import android.os.Bundle

/**
 * The settings entry both services name (`settingsActivity`): it opens the Pass app's settings route
 * (the `net.ismou.pass.SETTINGS` action) and finishes at once. Shows nothing of its own.
 */
class PassSettingsActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    startActivity(PassIntents.flowIntent(this, PassFlows.ACTION_SETTINGS, emptyMap(), "settings"))
    finish()
  }
}
