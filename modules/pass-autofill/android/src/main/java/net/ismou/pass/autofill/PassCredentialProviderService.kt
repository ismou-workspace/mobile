package net.ismou.pass.autofill

import android.os.CancellationSignal
import android.os.OutcomeReceiver
import android.util.Log
import androidx.credentials.exceptions.ClearCredentialException
import androidx.credentials.exceptions.CreateCredentialException
import androidx.credentials.exceptions.CreateCredentialUnknownException
import androidx.credentials.exceptions.GetCredentialException
import androidx.credentials.exceptions.GetCredentialUnknownException
import androidx.credentials.provider.BeginCreateCredentialRequest
import androidx.credentials.provider.BeginCreateCredentialResponse
import androidx.credentials.provider.BeginGetCredentialRequest
import androidx.credentials.provider.BeginGetCredentialResponse
import androidx.credentials.provider.CredentialProviderService
import androidx.credentials.provider.ProviderClearCredentialStateRequest

/**
 * Ismou Pass as a Credential Manager provider: passwords and passkeys (Android 14 and later). The
 * begin requests list the entries; the chosen entry runs through the picker or the direct answer
 * (see [PassFlowHost]). Declared in the manifest, with `res/xml/credential_provider.xml`.
 */
class PassCredentialProviderService : CredentialProviderService() {

  override fun onBeginGetCredentialRequest(
    request: BeginGetCredentialRequest,
    cancellationSignal: CancellationSignal,
    callback: OutcomeReceiver<BeginGetCredentialResponse, GetCredentialException>,
  ) {
    val caller = CredentialResponses.callerOf(request.callingAppInfo)
    if (caller == null || !PassAccount.ensureInstalled(this)) {
      callback.onError(GetCredentialUnknownException(getString(R.string.pass_credential_failed)))
      return
    }
    try {
      callback.onResult(CredentialResponses.beginGet(this, request, caller))
    } catch (error: Exception) {
      Log.w(TAG, "The credential list failed: ${error.javaClass.simpleName}")
      callback.onError(GetCredentialUnknownException(getString(R.string.pass_credential_failed)))
    }
  }

  override fun onBeginCreateCredentialRequest(
    request: BeginCreateCredentialRequest,
    cancellationSignal: CancellationSignal,
    callback: OutcomeReceiver<BeginCreateCredentialResponse, CreateCredentialException>,
  ) {
    val caller = CredentialResponses.callerOf(request.callingAppInfo)
    if (caller == null || !PassAccount.ensureInstalled(this)) {
      callback.onError(CreateCredentialUnknownException(getString(R.string.pass_credential_failed)))
      return
    }
    try {
      callback.onResult(CredentialResponses.beginCreate(this, request, caller))
    } catch (error: Exception) {
      Log.w(TAG, "The save entries failed: ${error.javaClass.simpleName}")
      callback.onError(CreateCredentialUnknownException(getString(R.string.pass_credential_failed)))
    }
  }

  override fun onClearCredentialStateRequest(
    request: ProviderClearCredentialStateRequest,
    cancellationSignal: CancellationSignal,
    callback: OutcomeReceiver<Void?, ClearCredentialException>,
  ) {
    // Pass keeps no state per app: nothing to clear.
    callback.onResult(null)
  }

  private companion object {
    const val TAG = "PassCredentials"
  }
}
