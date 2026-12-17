package net.ismou.pass.vault.bridge

import android.content.Context
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import javax.crypto.Cipher
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException
import kotlin.coroutines.suspendCoroutine

/** A biometric check that did not release the vault key: [code] is the vault's code (`BIOMETRIC_*`). */
class BiometricException(val code: String) : Exception(code)

/**
 * The biometric prompt around the vault's key. Only strong biometrics (fingerprint, or a face the
 * phone classes as strong) can use the key: a device PIN or pattern never does, and the prompt has no
 * fallback of its own. "Use the master password" is the negative button, which the app answers.
 */
internal object Biometrics {
  private const val STRONG = BiometricManager.Authenticators.BIOMETRIC_STRONG

  /** Whether this phone has a strong biometric enrolled and usable. */
  fun available(context: Context): Boolean =
    BiometricManager.from(context).canAuthenticate(STRONG) == BiometricManager.BIOMETRIC_SUCCESS

  /**
   * Shows the prompt on [activity] for [cipher], and resolves with it once the person is authenticated
   * (the prompt returns the same cipher, now usable). Throws [BiometricException] when cancelled, locked out, or failed.
   */
  suspend fun authenticate(activity: FragmentActivity, cipher: Cipher, title: String, subtitle: String, cancel: String): Cipher =
    suspendCoroutine { continuation ->
      val callback = object : BiometricPrompt.AuthenticationCallback() {
        override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
          val authenticated = result.cryptoObject?.cipher
          if (authenticated != null) {
            continuation.resume(authenticated)
          } else {
            continuation.resumeWithException(BiometricException("BIOMETRIC_FAILED"))
          }
        }

        override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
          // The error's text can name the device's sensor: only its code leaves here.
          continuation.resumeWithException(BiometricException(codeOf(errorCode)))
        }
      }
      // The prompt is a fragment: it is shown from the UI thread, where the app's activity lives.
      activity.runOnUiThread {
        val info = BiometricPrompt.PromptInfo.Builder()
          .setTitle(title)
          .setSubtitle(subtitle)
          .setAllowedAuthenticators(STRONG)
          .setNegativeButtonText(cancel)
          .build()
        BiometricPrompt(activity, ContextCompat.getMainExecutor(activity), callback)
          .authenticate(info, BiometricPrompt.CryptoObject(cipher))
      }
    }

  private fun codeOf(errorCode: Int): String = when (errorCode) {
    BiometricPrompt.ERROR_USER_CANCELED, BiometricPrompt.ERROR_NEGATIVE_BUTTON, BiometricPrompt.ERROR_CANCELED -> "BIOMETRIC_CANCELLED"
    BiometricPrompt.ERROR_LOCKOUT, BiometricPrompt.ERROR_LOCKOUT_PERMANENT -> "BIOMETRIC_LOCKED_OUT"
    else -> "BIOMETRIC_FAILED"
  }
}
