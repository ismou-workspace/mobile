package net.ismou.pass.vault.bridge

import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PersistableBundle
import net.ismou.pass.vault.clipboard.ClipboardPolicy

/** A secret on the clipboard: marked sensitive (the system hides its preview) and taken off after a while. */
class SensitiveClipboard(context: Context) {
  private val manager = context.getSystemService(ClipboardManager::class.java)
  private val handler = Handler(Looper.getMainLooper())
  private var pending: Runnable? = null

  fun copy(value: String, activity: Activity?) {
    val clip = ClipData.newPlainText("", value)
    clip.description.extras = PersistableBundle().apply { putBoolean(EXTRA_IS_SENSITIVE, true) }
    manager.setPrimaryClip(clip)
    pending?.let { handler.removeCallbacks(it) }
    pending = Runnable { clear(value, activity) }.also { handler.postDelayed(it, ClipboardPolicy.CLEAR_AFTER_MS) }
  }

  private fun clear(copied: String, activity: Activity?) {
    pending = null
    val readable = Build.VERSION.SDK_INT < Build.VERSION_CODES.Q || activity?.hasWindowFocus() == true
    val current = if (readable) manager.primaryClip?.getItemAt(0)?.text?.toString() else null
    if (!ClipboardPolicy.shouldClear(current, copied, readable)) return
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      manager.clearPrimaryClip()
    } else {
      manager.setPrimaryClip(ClipData.newPlainText("", ""))
    }
  }

  private companion object {
    /** `ClipDescription.EXTRA_IS_SENSITIVE` (Android 13); earlier versions ignore it. */
    const val EXTRA_IS_SENSITIVE = "android.content.extra.IS_SENSITIVE"
  }
}
