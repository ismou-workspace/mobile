package net.ismou.pass.autofill

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.security.keystore.KeyPermanentlyInvalidatedException
import android.util.Log
import android.view.WindowManager
import android.view.autofill.AutofillManager
import androidx.credentials.provider.PendingIntentHandler
import androidx.fragment.app.FragmentActivity
import javax.crypto.Cipher

/**
 * The authentication of one locked item: the translucent activity an autofill dataset (or a Credential Manager
 * entry) starts. It shows the biometric prompt over the app the person is in, opens the vault with the key sealed
 * on this device, and answers the item: an autofill dataset as `EXTRA_AUTHENTICATION_RESULT`, or a credential
 * response. It is not exported, excluded from recents and kept out of history.
 *
 * A biometric that is cancelled, locked out, off, or invalidated hands over to the Pass app's picker for the same
 * item (the `EXTRA_ITEM_ID` flow), where the master password opens the vault; its answer is this activity's.
 */
class ItemAuthActivity : FragmentActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
    val itemId = intent.getStringExtra(FlowCodec.EXTRA_ITEM_ID)
    if (itemId == null || !PassAccount.ensureInstalled(this)) {
      finishWith(Activity.RESULT_CANCELED, null)
      return
    }
    val extras = PassIntents.stringExtrasOf(intent)
    if (PassHost.isUnlocked()) {
      answer(itemId, extras)
      return
    }
    val cipher: Cipher? = try {
      PassHost.biometric().unlockCipher()
    } catch (error: KeyPermanentlyInvalidatedException) {
      // A fingerprint or face was enrolled since: the key is gone for good, the master password opens the vault.
      PassHost.forgetBiometricUnlock()
      null
    }
    if (cipher == null) {
      forwardToPass(itemId)
      return
    }
    Biometrics.show(
      this,
      cipher,
      title = getString(R.string.pass_item_auth_title),
      subtitle = getString(R.string.pass_item_auth_subtitle),
      cancel = getString(R.string.pass_item_auth_cancel),
      onSuccess = { authenticated -> unlockAndAnswer(itemId, authenticated) },
      onFailure = { code ->
        Log.i(TAG, "Biometric unlock did not open the vault: $code")
        forwardToPass(itemId)
      },
    )
  }

  private fun unlockAndAnswer(itemId: String, authenticated: Cipher) {
    try {
      PassHost.vault().unlockWith(PassHost.biometric().open(authenticated))
    } catch (error: Exception) {
      // The class only. A sealed key that can't open is forgotten, with the index that depends on it.
      Log.w(TAG, "The sealed vault key could not be opened: ${error.javaClass.simpleName}")
      PassHost.forgetBiometricUnlock()
      forwardToPass(itemId)
      return
    }
    answer(itemId, PassIntents.stringExtrasOf(intent))
  }

  /** The answer for [itemId] now that the vault is unlocked; a cancelled answer when the item is gone. */
  private fun answer(itemId: String, extras: Map<String, String>) {
    val result: Intent? = try {
      if (extras[FlowCodec.EXTRA_SOURCE] == PassIntents.SOURCE_AUTOFILL) {
        val target = PassIntents.autofillTargetOf(intent, extras)
        val dataset = target?.let { AutofillResponses.datasetOfItem(this, it, itemId) }
        dataset?.let { Intent().putExtra(AutofillManager.EXTRA_AUTHENTICATION_RESULT, it) }
      } else {
        val request = PendingIntentHandler.retrieveProviderGetCredentialRequest(intent)
        val caller = request?.let { CredentialResponses.callerOf(it.callingAppInfo) }
        val item = AutofillResponses.unlockedItems().firstOrNull { it.id == itemId }
        if (request == null || caller == null || item == null) null
        else CredentialResponses.answerGet(request, PickRequest(PickKind.LOGIN, PickPurpose.FILL, caller), item)
      }
    } catch (error: Exception) {
      Log.w(TAG, "The item could not be answered: ${error.javaClass.simpleName}")
      null
    }
    if (result == null) finishWith(Activity.RESULT_CANCELED, null) else finishWith(Activity.RESULT_OK, result)
  }

  /** The Pass app's picker for the item, the same flow as before: it asks for the master password first. Its answer is ours. */
  private fun forwardToPass(itemId: String) {
    val forward = Intent(intent)
      .setAction(PassFlows.ACTION_PICK)
      .setClassName(packageName, PassIntents.PASS_ACTIVITY)
      .putExtra(FlowCodec.EXTRA_ITEM_ID, itemId)
    @Suppress("DEPRECATION")
    startActivityForResult(forward, PASS_REQUEST)
  }

  /** The Pass app's answer, passed on as this activity's own. */
  @Suppress("DEPRECATION")
  override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
    super.onActivityResult(requestCode, resultCode, data)
    if (requestCode == PASS_REQUEST) finishWith(resultCode, data)
  }

  private fun finishWith(code: Int, data: Intent?) {
    setResult(code, data)
    finish()
  }

  companion object {
    /** The action of the item's authentication intent (not a flow the Pass app answers). */
    const val ACTION = "net.ismou.pass.ITEM_AUTH"
    private const val TAG = "ItemAuthActivity"
    private const val PASS_REQUEST = 1
  }
}
