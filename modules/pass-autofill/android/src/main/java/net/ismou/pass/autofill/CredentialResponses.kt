package net.ismou.pass.autofill

import android.content.Context
import android.content.Intent
import androidx.credentials.CreatePasswordRequest
import androidx.credentials.CreatePasswordResponse
import androidx.credentials.CreatePublicKeyCredentialRequest
import androidx.credentials.CreatePublicKeyCredentialResponse
import androidx.credentials.GetCredentialResponse
import androidx.credentials.GetPublicKeyCredentialOption
import androidx.credentials.PasswordCredential
import androidx.credentials.PublicKeyCredential
import androidx.credentials.provider.Action
import androidx.credentials.provider.AuthenticationAction
import androidx.credentials.provider.BeginCreateCredentialRequest
import androidx.credentials.provider.BeginCreateCredentialResponse
import androidx.credentials.provider.BeginCreatePublicKeyCredentialRequest
import androidx.credentials.provider.BeginCreatePasswordCredentialRequest
import androidx.credentials.provider.BeginGetCredentialRequest
import androidx.credentials.provider.BeginGetCredentialResponse
import androidx.credentials.provider.BeginGetPasswordOption
import androidx.credentials.provider.BeginGetPublicKeyCredentialOption
import androidx.credentials.provider.CallingAppInfo
import androidx.credentials.provider.CreateEntry
import androidx.credentials.provider.PasswordCredentialEntry
import androidx.credentials.provider.PendingIntentHandler
import androidx.credentials.provider.ProviderCreateCredentialRequest
import androidx.credentials.provider.ProviderGetCredentialRequest
import androidx.credentials.provider.PublicKeyCredentialEntry
import net.ismou.pass.vault.model.Common
import net.ismou.pass.vault.model.DecryptedItem
import net.ismou.pass.vault.model.LoginContent
import net.ismou.pass.vault.passkey.AssertPasskeyRequest
import net.ismou.pass.vault.passkey.PassPasskeyAuthenticator
import java.net.URI
import java.net.URISyntaxException
import java.util.Locale

/** Credential Manager's side of the flows: who asks, what the list offers, and the answer to a chosen entry. */
internal object CredentialResponses {
  /**
   * The caller of a request. An app is itself. A browser's origin is taken only when the browser is on
   * the privileged allow-list (its digests verified); an origin from anyone else is refused (null).
   */
  fun callerOf(info: CallingAppInfo?): Caller? {
    if (info == null) return null
    val packageName = info.packageName
    val origin: String? = try {
      info.getOrigin(BrowserAllowList.privilegedAllowlistJson())
    } catch (error: IllegalStateException) {
      return null
    }
    if (origin == null) return Caller.App(packageName)
    return webCallerOf(packageName, origin)
  }

  /** A web caller from an origin such as `https://login.example.com`; null for anything else (or a non-default port). */
  fun webCallerOf(packageName: String, origin: String): Caller? {
    val uri = try {
      URI(origin)
    } catch (error: URISyntaxException) {
      return null
    }
    val scheme = uri.scheme?.lowercase(Locale.ROOT) ?: return null
    if (scheme != "https" && scheme != "http") return null
    val host = CallerResolver.validHost(uri.host ?: return null) ?: return null
    val defaultPort = if (scheme == "https") 443 else 80
    if (uri.port != -1 && uri.port != defaultPort) return null
    return Caller.Web(packageName, scheme, host)
  }

  /** The response to a begin-get: the entries the vault offers the caller, or the unlock when it is locked. */
  fun beginGet(context: Context, request: BeginGetCredentialRequest, caller: Caller): BeginGetCredentialResponse {
    val options = request.beginGetCredentialOptions
    val password = options.filterIsInstance<BeginGetPasswordOption>().firstOrNull()
    val passkey = options.filterIsInstance<BeginGetPublicKeyCredentialOption>().firstOrNull()
    val requestedRpId = passkey?.requestJson?.let { PasskeyJson.rpIdOf(it) } ?: (caller as? Caller.Web)?.host
    val locked = !PassHost.isUnlocked()
    // Locked, the logins come from the suggestion index when it is on: each one authenticates its own item.
    val index = if (locked) PassHost.lockedSuggestions() else null
    val entries = when {
      index != null -> CredentialPlanner.planLockedGet(caller, index, wantPasswords = password != null)
      else -> CredentialPlanner.planGet(
        caller = caller,
        items = if (locked) emptyList() else AutofillResponses.unlockedItems(),
        locked = locked,
        wantPasswords = password != null,
        wantPasskeys = passkey != null,
        requestedRpId = requestedRpId,
      )
    }
    val pickerKind = if (passkey != null && password == null) PickKind.PASSKEY else PickKind.LOGIN
    val builder = BeginGetCredentialResponse.Builder()
    for (entry in entries) {
      when (entry) {
        is CredentialEntry.Passkey -> passkey?.let { option ->
          val intent = entryIntent(context, PickKind.PASSKEY, caller, entry.itemId, entry.rpId)
          builder.addCredentialEntry(
            PublicKeyCredentialEntry.Builder(
              context,
              entry.userName.ifEmpty { entry.title },
              PassIntents.activityPendingIntent(context, intent),
              option,
            ).setDisplayName(entry.title).build(),
          )
        }
        is CredentialEntry.Password -> password?.let { option ->
          val intent = if (index != null) {
            // Locked: the item's own authentication answers the entry (ItemAuthActivity), with the same answer.
            val extras = FlowCodec.encode(PickRequest(PickKind.LOGIN, PickPurpose.FILL, caller)) + (FlowCodec.EXTRA_ITEM_ID to entry.itemId)
            PassIntents.itemAuthIntent(context, extras, PassIntents.SOURCE_CREDENTIAL)
          } else {
            entryIntent(context, PickKind.LOGIN, caller, entry.itemId, null)
          }
          builder.addCredentialEntry(
            PasswordCredentialEntry.Builder(
              context,
              entry.username.ifEmpty { entry.title },
              PassIntents.activityPendingIntent(context, intent),
              option,
            ).setDisplayName(entry.title).build(),
          )
        }
        CredentialEntry.OpenPicker -> {
          val intent = PassIntents.flowIntent(
            context,
            PassFlows.ACTION_PICK,
            FlowCodec.encode(PickRequest(pickerKind, PickPurpose.FILL, caller, requestedRpId)),
            PassIntents.SOURCE_CREDENTIAL,
          )
          builder.addAction(
            Action.Builder(context.getString(R.string.pass_credential_open), PassIntents.activityPendingIntent(context, intent)).build(),
          )
        }
        CredentialEntry.Authenticate -> {
          val intent = PassIntents.flowIntent(context, PassFlows.ACTION_UNLOCK, emptyMap(), PassIntents.SOURCE_CREDENTIAL)
          builder.addAuthenticationAction(
            AuthenticationAction(context.getString(R.string.pass_credential_unlock), PassIntents.activityPendingIntent(context, intent)),
          )
        }
        is CredentialEntry.Save -> Unit
      }
    }
    return builder.build()
  }

  /** The response to a begin-create: one entry that opens the picker to save into an item (or unlocks first). */
  fun beginCreate(context: Context, request: BeginCreateCredentialRequest, caller: Caller): BeginCreateCredentialResponse {
    val builder = BeginCreateCredentialResponse.Builder()
    val locked = !PassHost.isUnlocked()
    val kinds = buildList {
      if (request is BeginCreatePublicKeyCredentialRequest) add(PickKind.PASSKEY)
      if (request is BeginCreatePasswordCredentialRequest) add(PickKind.LOGIN)
    }
    for (kind in kinds) {
      // The rpId is checked when the passkey is made: here the caller's own host is the best guess.
      val rpId = (caller as? Caller.Web)?.host
      val entries = CredentialPlanner.planCreate(caller, locked, kind, rpId)
      if (entries.isEmpty()) continue
      val purpose = if (kind == PickKind.PASSKEY) PickPurpose.SAVE_PASSKEY else PickPurpose.SAVE_LOGIN
      val intent = PassIntents.flowIntent(
        context,
        PassFlows.ACTION_PICK,
        FlowCodec.encode(PickRequest(kind, purpose, caller, rpId)),
        PassIntents.SOURCE_CREDENTIAL,
      )
      builder.addCreateEntry(
        CreateEntry.Builder(context.getString(R.string.pass_credential_save), PassIntents.activityPendingIntent(context, intent)).build(),
      )
    }
    return builder.build()
  }

  /** The answer to a chosen get entry: the password, or a passkey signed for the page's challenge. */
  fun answerGet(providerRequest: ProviderGetCredentialRequest, pick: PickRequest, item: DecryptedItem): Intent {
    val login = item.content as? LoginContent ?: throw IllegalArgumentException("The item is not a login.")
    val intent = Intent()
    if (pick.kind == PickKind.PASSKEY) {
      val option = providerRequest.credentialOptions.filterIsInstance<GetPublicKeyCredentialOption>().firstOrNull()
        ?: throw IllegalArgumentException("The request has no passkey option.")
      val origin = (pick.caller as? Caller.Web)?.origin ?: throw IllegalArgumentException("Passkeys need a web page.")
      val challenge = PasskeyJson.parseGet(option.requestJson, origin).challenge
      val usable = login.passkeys.filter { CredentialPlanner.passkeyAllowed(it.rpId, pick.caller) }
      val passkey = usable.firstOrNull { it.rpId == pick.rpId } ?: usable.firstOrNull()
        ?: throw IllegalArgumentException("The login has no passkey for this page.")
      val assertion = PassPasskeyAuthenticator().assert(passkey, AssertPasskeyRequest(origin, challenge))
      PendingIntentHandler.setGetCredentialResponse(
        intent,
        GetCredentialResponse(PublicKeyCredential(PasskeyJson.assertionJson(assertion))),
      )
    } else {
      PendingIntentHandler.setGetCredentialResponse(
        intent,
        GetCredentialResponse(PasswordCredential(login.username, login.password)),
      )
    }
    return intent
  }

  /**
   * The answer to a chosen create: the passkey is made for the page and saved into the chosen login
   * (or a new one), or the password is saved. Writes go to the vault.
   */
  fun answerCreate(providerRequest: ProviderCreateCredentialRequest, pick: PickRequest, itemId: String, items: List<DecryptedItem>): Intent {
    val intent = Intent()
    val vault = PassHost.vault()
    val existing = if (itemId == NEW_ITEM) null else items.firstOrNull { it.id == itemId }
      ?: throw IllegalArgumentException("The item is gone.")
    val existingLogin = existing?.content as? LoginContent
    when (val call = providerRequest.callingRequest) {
      is CreatePublicKeyCredentialRequest -> {
        val origin = (pick.caller as? Caller.Web)?.origin ?: throw IllegalArgumentException("Passkeys need a web page.")
        val created = PassPasskeyAuthenticator().create(PasskeyJson.parseCreate(call.requestJson, origin), System.currentTimeMillis())
        val passkey = created.passkey
        if (existing == null || existingLogin == null) {
          vault.createItem(
            vaultIdOrThrow(),
            LoginContent(
              common = Common(title = passkey.rpName.ifEmpty { pick.caller.title }),
              username = passkey.userName,
              urls = listOf(AlwaysLink.addressOf(pick.caller)),
              passkeys = listOf(passkey),
            ),
          )
        } else {
          vault.updateItem(existing, existingLogin.copy(passkeys = existingLogin.passkeys + passkey))
        }
        PendingIntentHandler.setCreateCredentialResponse(
          intent,
          CreatePublicKeyCredentialResponse(PasskeyJson.creationJson(created)),
        )
      }
      is CreatePasswordRequest -> {
        if (existing == null || existingLogin == null) {
          vault.createItem(vaultIdOrThrow(), FillPlanner.newLogin(pick.caller, call.id, call.password))
        } else {
          val next = existingLogin.copy(username = call.id, password = call.password)
          vault.updateItem(existing, next)
        }
        PendingIntentHandler.setCreateCredentialResponse(intent, CreatePasswordResponse())
      }
      else -> throw IllegalArgumentException("The credential kind is not one Pass saves.")
    }
    return intent
  }

  private fun vaultIdOrThrow(): String =
    PassHost.cache().load()?.vaults?.firstOrNull()?.id ?: throw IllegalStateException("The vault is not set up.")

  /** The intent of a direct entry: the picker is skipped, the answer is [itemId]. */
  private fun entryIntent(context: Context, kind: PickKind, caller: Caller, itemId: String, rpId: String?): Intent {
    val extras = FlowCodec.encode(PickRequest(kind, PickPurpose.FILL, caller, rpId)).toMutableMap()
    extras[FlowCodec.EXTRA_ITEM_ID] = itemId
    return PassIntents.flowIntent(context, PassFlows.ACTION_PICK, extras, PassIntents.SOURCE_CREDENTIAL)
  }
}
