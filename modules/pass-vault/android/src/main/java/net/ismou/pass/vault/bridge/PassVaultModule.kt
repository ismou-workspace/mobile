package net.ismou.pass.vault.bridge

import android.content.Context
import android.content.Intent
import android.security.keystore.KeyPermanentlyInvalidatedException
import android.util.Log
import androidx.fragment.app.FragmentActivity
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import net.ismou.core.AppSessionException
import net.ismou.core.SignInRequiredException
import net.ismou.pass.autofill.Caller
import net.ismou.pass.autofill.FlowRequest
import net.ismou.pass.autofill.LinkChoice
import net.ismou.pass.autofill.PassAccount
import net.ismou.pass.autofill.PassFlowHost
import net.ismou.pass.autofill.PassFlows
import net.ismou.pass.autofill.PassHost
import net.ismou.pass.autofill.PickRequest
import net.ismou.pass.autofill.PickResult
import net.ismou.pass.vault.LockedException
import net.ismou.pass.vault.PassUnreachableException
import net.ismou.pass.vault.RevisionConflictException
import net.ismou.pass.vault.UnauthorizedException
import net.ismou.pass.vault.WrongPasswordException
import net.ismou.pass.vault.WrongPinException
import net.ismou.pass.vault.WrongRecoveryKeyException
import net.ismou.pass.vault.api.ItemRecord
import net.ismou.pass.vault.api.VaultKeyRecord
import net.ismou.pass.vault.model.DecryptedItem
import net.ismou.pass.vault.model.ItemCodec
import net.ismou.pass.vault.model.ItemContent
import net.ismou.pass.vault.model.ItemType
import net.ismou.pass.vault.model.RecordCodec
import net.ismou.pass.vault.session.PassVault
import net.ismou.pass.vault.session.VaultState
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException

/**
 * The Expo module of Ismou Pass (`src/index.ts`): the vault for the app's screens, over the Kotlin
 * vault and the autofill module, which it hosts. It also is the app's main activity's side of the
 * flows: the activity's intents go to [PassFlowHost] (its `onNewIntent`, and its `onDestroy`), so the
 * app needs no code of its own for them.
 *
 * Errors reach JavaScript as a [CodedException] whose code is one of the vault's codes (`src/index.ts`).
 * Their messages are fixed sentences: a message never carries a password, a key, or decrypted data.
 */
class PassVaultModule : Module() {
  /** The activity intent the flows already saw: an intent is handled once, however often the activity resumes. */
  @Volatile
  private var handled: Intent? = null

  private val context: Context
    get() = appContext.reactContext?.applicationContext ?: throw fail("UNKNOWN")

  override fun definition() =
    ModuleDefinition {
      Name("PassVault")

      Events("vaultChanged", "flowPending")

      OnCreate {
        PassFlows.setListener { request -> sendEvent("flowPending", mapOf("flow" to flowMap(request))) }
      }

      // The app's main activity is started again with a flow (`onNewIntent`): the intent becomes its intent.
      OnNewIntent { intent ->
        appContext.currentActivity?.intent = intent
        handleActivityIntent()
      }

      // The activity comes to the front: a flow it was started with is handled, once.
      OnActivityEntersForeground { handleActivityIntent() }

      OnActivityDestroys {
        appContext.currentActivity?.let { PassFlowHost.onDestroy(it) }
      }

      AsyncFunction("getStatus") {
        guarded {
          val vault = vault()
          val idle = vault.idleMillis()
          if (idle != null) {
            mapOf("state" to "unlocked", "idleMillis" to idle)
          } else {
            mapOf("state" to if (isSetUp(vault)) "locked" else "missing", "idleMillis" to null)
          }
        }
      }

      AsyncFunction("setUp") { password: String ->
        guarded {
          val vault = vault()
          val recoveryKey = vault.setUp(password)
          // Best effort, after the server has the key: a failed sync must not lose the recovery key shown next.
          syncBestEffort(vault)
          notifyVault(vault)
          mapOf("recoveryKey" to recoveryKey)
        }
      }

      AsyncFunction("unlock") { password: String ->
        guarded {
          val vault = vault()
          vault.unlock(recordForUnlock(vault), password)
          afterUnlock(vault)
        }
      }

      AsyncFunction("unlockWithRecoveryKey") { recoveryKey: String, newPassword: String ->
        guarded {
          val vault = vault()
          val record = recordForUnlock(vault)
          vault.unlockWithRecoveryKey(record, recoveryKey)
          // The recovery key opened the vault: the person chose a new master password, which wraps the same key.
          vault.setPassword(record, newPassword)
          afterUnlock(vault)
        }
      }

      // A new recovery key, returned once: the old one stops working (the vault key's wrap is replaced on the server).
      AsyncFunction("regenerateRecoveryKey") {
        guarded {
          val vault = vault()
          if (vault.state !is VaultState.Unlocked) throw fail("LOCKED")
          val record = vault.vaultKeyRecord() ?: throw fail("NOT_SET_UP")
          mapOf("recoveryKey" to vault.resetRecoveryKey(record))
        }
      }

      AsyncFunction("lock") {
        if (PassHost.isInstalled) {
          PassHost.vault().lock()
          notifyVault(PassHost.vault())
        }
      }

      AsyncFunction("touch") {
        if (PassHost.isInstalled) PassHost.vault().touch()
      }

      AsyncFunction("listItems") {
        guarded {
          val vault = vault()
          val items = try {
            vault.items().items
          } catch (error: PassUnreachableException) {
            // Offline: the records the last sync kept, read the same way.
            vault.decryptItems(PassHost.cache().load()?.items ?: throw error).items
          }
          items.map { itemMap(it) }
        }
      }

      AsyncFunction("createItem") { kind: String, content: Map<String, Any?> ->
        guarded {
          val vault = vault()
          val type = typeOf(kind)
          val record = vault.createItem(vault.defaultVaultId(), itemOf(content, type))
          itemMap(decrypted(vault, record))
        }
      }

      AsyncFunction("updateItem") { id: String, content: Map<String, Any?> ->
        guarded {
          val vault = vault()
          val existing = existing(vault, id)
          // An item keeps its kind: the content is read as the kind it already has.
          val record = vault.updateItem(existing, itemOf(content, existing.content.type))
          itemMap(decrypted(vault, record))
        }
      }

      AsyncFunction("setTrashed") { id: String, trashed: Boolean ->
        guarded {
          val vault = vault()
          vault.setTrashed(existing(vault, id), trashed)
        }
      }

      AsyncFunction("deleteItem") { id: String ->
        guarded {
          val vault = vault()
          vault.deleteItem(existing(vault, id))
        }
      }

      AsyncFunction("getSettings") {
        guarded {
          val settings = vault().settings()
          jsonToMap(JSONObject(RecordCodec.encodeSettings(settings.content)))
        }
      }

      AsyncFunction("saveSettings") { content: Map<String, Any?> ->
        guarded {
          val vault = vault()
          val current = vault.settings()
          vault.saveSettings(current, RecordCodec.decodeSettings(jsonOf(content).toString()))
        }
      }

      AsyncFunction("completePick") { result: Map<String, Any?> ->
        guarded {
          val answer = if (result["cancelled"] == true) {
            PickResult.Cancelled
          } else {
            val itemId = result["itemId"] as? String ?: throw fail("UNKNOWN")
            val link = LinkChoice.of(result["link"] as? String) ?: throw fail("UNKNOWN")
            PickResult.Chosen(itemId, link)
          }
          if (!PassFlows.complete(answer)) throw fail("UNKNOWN")
        }
      }

      AsyncFunction("completeUnlock") {
        guarded {
          if (!PassHost.isInstalled || PassHost.vault().state !is VaultState.Unlocked) throw fail("LOCKED")
          if (!PassFlows.complete(PickResult.Unlocked)) throw fail("UNKNOWN")
        }
      }

      // Biometric unlock: the vault key, sealed on this device, opened by a strong biometric check.
      // The three texts are the app's (translated); the prompt shows them, the app's negative answer is the master password.
      AsyncFunction("biometricStatus") {
        guarded {
          vault()
          mapOf(
            "available" to Biometrics.available(context),
            "enabled" to PassHost.biometric().isEnabled,
            "reason" to Biometrics.reason(context),
          )
        }
      }

      AsyncFunction("enableBiometricUnlock") Coroutine { title: String, subtitle: String, cancel: String ->
        guarded {
          val vault = vault()
          if (vault.state !is VaultState.Unlocked) throw fail("LOCKED")
          val biometric = PassHost.biometric()
          // A new key, the old one forgotten: a cancelled prompt leaves biometric unlock off.
          val cipher = biometric.enrollCipher()
          val authenticated = Biometrics.authenticate(fragmentActivity(), cipher, title, subtitle, cancel)
          vault.withKey { key -> biometric.seal(authenticated, key) }
        }
      }

      AsyncFunction("disableBiometricUnlock") {
        guarded {
          vault()
          PassHost.biometric().disable()
        }
      }

      AsyncFunction("unlockWithBiometrics") Coroutine { title: String, subtitle: String, cancel: String ->
        guarded {
          val vault = vault()
          val biometric = PassHost.biometric()
          val cipher = try {
            biometric.unlockCipher() ?: throw BiometricException("BIOMETRIC_UNAVAILABLE")
          } catch (error: KeyPermanentlyInvalidatedException) {
            // A fingerprint or face was enrolled since: the key is gone for good, the master password opens the vault.
            biometric.disable()
            throw error
          }
          val authenticated = Biometrics.authenticate(fragmentActivity(), cipher, title, subtitle, cancel)
          vault.unlockWith(biometric.open(authenticated))
          afterUnlock(vault)
        }
      }

      AsyncFunction("pendingFlow") {
        guarded {
          handleActivityIntent()
          flowMap(PassFlows.pending())
        }
      }
    }

  /** The installed vault, the account checked first: no account on the device means `UNAUTHORIZED`. */
  private fun vault(): PassVault {
    if (!PassAccount.ensureInstalled(context)) throw fail("UNAUTHORIZED")
    return PassHost.vault()
  }

  /** Makes the app's flow (the intent of the activity, if any) start in the autofill module, once. */
  private fun handleActivityIntent() {
    val activity = appContext.currentActivity ?: return
    val intent = activity.intent ?: return
    if (intent === handled) return
    handled = intent
    PassFlowHost.onIntent(activity, intent)
  }

  /** The key's wraps to unlock with: the server's, else the cached ones when the server can't be reached. */
  private fun recordForUnlock(vault: PassVault): VaultKeyRecord = try {
    vault.vaultKeyRecord() ?: throw fail("NOT_SET_UP")
  } catch (error: PassUnreachableException) {
    PassHost.cache().load()?.vaultKey ?: throw error
  }

  private fun isSetUp(vault: PassVault): Boolean = try {
    vault.vaultKeyRecord() != null
  } catch (error: PassUnreachableException) {
    // Offline: what the last sync kept decides; with nothing kept, the server is needed.
    val kept = PassHost.cache().load() ?: throw error
    kept.vaultKey != null
  }

  private fun afterUnlock(vault: PassVault) {
    syncBestEffort(vault)
    notifyVault(vault)
  }

  /** Refreshes the cache for autofill; a failure leaves the cache as it was (the next sync or write fills it). */
  private fun syncBestEffort(vault: PassVault) {
    try {
      vault.syncCache()
    } catch (error: Exception) {
      Log.w(TAG, "The cache was not refreshed: ${error.javaClass.simpleName}")
    }
  }

  private fun notifyVault(vault: PassVault) {
    val idle = vault.idleMillis()
    sendEvent("vaultChanged", mapOf("state" to if (idle != null) "unlocked" else "locked", "idleMillis" to idle))
  }

  private fun existing(vault: PassVault, id: String): DecryptedItem =
    vault.findItem(id) ?: throw fail("UNKNOWN")

  private fun decrypted(vault: PassVault, record: ItemRecord): DecryptedItem =
    vault.decryptItems(listOf(record)).items.firstOrNull() ?: throw fail("UNKNOWN")

  private fun typeOf(kind: String): ItemType = ItemType.entries.firstOrNull { it.wire == kind } ?: throw fail("UNKNOWN")

  /** The item's content as the codec reads it, with the kind the call names (the codec reads the `type` key). */
  private fun itemOf(content: Map<String, Any?>, type: ItemType): ItemContent {
    val json = jsonOf(content).put("type", type.wire)
    return ItemCodec.decode(json.toString())
  }

  private fun itemMap(item: DecryptedItem): Map<String, Any?> = mapOf(
    "id" to item.id,
    "vaultId" to item.vaultId,
    "revision" to item.revision,
    "trashed" to (item.trashedAt != null),
    "kind" to item.content.type.wire,
    "content" to jsonToMap(JSONObject(ItemCodec.encode(item.content))),
  )

  private fun flowMap(request: FlowRequest?): Map<String, Any?>? = when (request) {
    null -> null
    FlowRequest.Unlock -> mapOf("kind" to "unlock")
    is FlowRequest.Pick -> mapOf("kind" to "pick", "pick" to pickMap(request.request))
  }

  private fun pickMap(pick: PickRequest): Map<String, Any?> = buildMap {
    put("kind", pick.kind.wire)
    put("purpose", pick.purpose.wire)
    put("caller", callerMap(pick.caller))
    pick.rpId?.let { put("rpId", it) }
  }

  private fun callerMap(caller: Caller): Map<String, Any?> = when (caller) {
    is Caller.App -> mapOf("packageName" to caller.packageName)
    is Caller.Web -> mapOf("web" to caller.origin)
  }

  /**
   * Runs [block], and rethrows its failure as the vault's coded error: the code is the vault's, the message a
   * fixed sentence for it.
   */
  private inline fun <T> guarded(block: () -> T): T = try {
    block()
  } catch (error: CodedException) {
    throw error
  } catch (error: Exception) {
    throw fail(codeOf(error), error)
  }

  /** The activity the biometric prompt is shown on: the app's main activity, a fragment host. */
  private fun fragmentActivity(): FragmentActivity =
    appContext.currentActivity as? FragmentActivity ?: throw BiometricException("BIOMETRIC_UNAVAILABLE")

  private fun codeOf(error: Throwable): String = when (error) {
    is WrongPasswordException, is WrongRecoveryKeyException, is WrongPinException -> "WRONG_PASSWORD"
    is LockedException -> "LOCKED"
    is RevisionConflictException -> "REVISION_CONFLICT"
    is UnauthorizedException, is SignInRequiredException, is AppSessionException -> "UNAUTHORIZED"
    is PassUnreachableException, is IOException -> "OFFLINE"
    is BiometricException -> error.code
    is KeyPermanentlyInvalidatedException -> "BIOMETRIC_CHANGED"
    else -> "UNKNOWN"
  }

  private fun fail(code: String, cause: Throwable? = null): CodedException = CodedException(code, messageOf(code), cause)

  private fun messageOf(code: String): String = when (code) {
    "WRONG_PASSWORD" -> "The password is wrong."
    "NOT_SET_UP" -> "Ismou Pass is not set up on this account."
    "OFFLINE" -> "Ismou Pass could not be reached."
    "LOCKED" -> "The vault is locked."
    "REVISION_CONFLICT" -> "The item changed elsewhere since it was read: read it again."
    "UNAUTHORIZED" -> "Sign in to Ismou again."
    "BIOMETRIC_CANCELLED" -> "The biometric check was cancelled."
    "BIOMETRIC_LOCKED_OUT" -> "Too many attempts: use the master password."
    "BIOMETRIC_CHANGED" -> "The fingerprint or face changed: the master password is needed."
    "BIOMETRIC_UNAVAILABLE" -> "Biometric unlock is not available on this phone."
    "BIOMETRIC_FAILED" -> "The biometric check failed."
    else -> "Ismou Pass could not do that."
  }

  companion object {
    private const val TAG = "PassVaultModule"

    /** A JavaScript object as the JSON object the codecs read (nested maps and lists included). */
    fun jsonOf(map: Map<String, Any?>): JSONObject = toJson(map) as JSONObject

    private fun toJson(value: Any?): Any = when (value) {
      null -> JSONObject.NULL
      is Map<*, *> -> JSONObject().also { o -> value.forEach { (k, v) -> o.put(k.toString(), toJson(v)) } }
      is List<*> -> JSONArray().also { a -> value.forEach { a.put(toJson(it)) } }
      is String, is Boolean, is Int, is Long, is Double -> value
      is Number -> value.toDouble()
      else -> value.toString()
    }

    /** A JSON object as the Map Expo sends to JavaScript (nested objects and arrays included). */
    fun jsonToMap(o: JSONObject): Map<String, Any?> = o.keys().asSequence().associateWith { jsonValue(o.opt(it)) }

    private fun jsonValue(value: Any?): Any? = when (value) {
      is JSONObject -> jsonToMap(value)
      is JSONArray -> (0 until value.length()).map { jsonValue(value.opt(it)) }
      JSONObject.NULL -> null
      else -> value
    }
  }
}
