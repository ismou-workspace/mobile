package net.ismou.pass.autofill

import net.ismou.pass.vault.match.Matching
import net.ismou.pass.vault.model.DecryptedItem
import net.ismou.pass.vault.model.LoginContent
import net.ismou.pass.vault.model.SiteTargets
import net.ismou.pass.vault.passkey.WebAuthn

/** One row the provider offers in Credential Manager. */
sealed interface CredentialEntry {
  /** A passkey of [itemId] (its [credentialId] and rpId). */
  data class Passkey(val itemId: String, val credentialId: String, val rpId: String, val title: String, val userName: String) : CredentialEntry

  /** A login of [itemId]: its password, for [username]. */
  data class Password(val itemId: String, val title: String, val username: String) : CredentialEntry

  /** Opens the picker, to choose any item. */
  object OpenPicker : CredentialEntry

  /** The vault is locked: unlocking comes first, then the entries. */
  object Authenticate : CredentialEntry

  /** A creation: the new credential is saved into an item the person picks, of [kind]. */
  data class Save(val kind: PickKind) : CredentialEntry
}

/** The Credential Manager rules as plain functions: the order of entries, and who may use a passkey. */
object CredentialPlanner {
  /**
   * Whether a passkey of [rpId] may answer [caller]: only a web page (from a trusted browser) whose
   * origin the rpId covers (`WebAuthn.rpIdAllowed`). An app's passkey request needs Digital Asset
   * Links to be verified first, and that is not built yet, so an app gets no passkey.
   */
  fun passkeyAllowed(rpId: String, caller: Caller): Boolean =
    caller is Caller.Web && WebAuthn.rpIdAllowed(rpId, caller.origin)

  /**
   * The entries of a get request: when locked, only [CredentialEntry.Authenticate]. Otherwise the
   * passkeys first (the request's own rpId before the others, then the vault's order), then the
   * passwords (best match first), then the picker's entry.
   */
  fun planGet(
    caller: Caller,
    items: List<DecryptedItem>,
    locked: Boolean,
    wantPasswords: Boolean,
    wantPasskeys: Boolean,
    requestedRpId: String?,
  ): List<CredentialEntry> {
    if (locked) return listOf(CredentialEntry.Authenticate)
    val out = mutableListOf<CredentialEntry>()
    if (wantPasskeys) {
      val passkeys = items
        .filter { it.trashedAt == null }
        .flatMap { item ->
          val login = item.content as? LoginContent ?: return@flatMap emptyList()
          login.passkeys.filter { passkeyAllowed(it.rpId, caller) }.map { item to it }
        }
        // Stable: among equal rank, the vault's order stays.
        .sortedBy { (_, passkey) -> if (passkey.rpId == requestedRpId) 0 else 1 }
      out += passkeys.map { (item, passkey) ->
        CredentialEntry.Passkey(item.id, passkey.credentialId, passkey.rpId, item.content.common.title, passkey.userName)
      }
    }
    if (wantPasswords) {
      out += Matching.rankLogins(items, caller.page).map { candidate ->
        val login = candidate.item.content as LoginContent
        CredentialEntry.Password(candidate.item.id, candidate.item.content.common.title, login.username)
      }
    }
    out += CredentialEntry.OpenPicker
    return out
  }

  /**
   * The entries of a get request while the vault is locked, from the suggestion index: the logins of the page, as
   * passwords (the index keeps no passkey), then the picker's entry. The index has no login for the page, or the
   * request wants passkeys only: the unlock entry, as before.
   */
  fun planLockedGet(caller: Caller, index: List<SiteTargets>, wantPasswords: Boolean): List<CredentialEntry> {
    if (!wantPasswords) return listOf(CredentialEntry.Authenticate)
    val logins = Matching.rankLogins(index, caller.page)
    if (logins.isEmpty()) return listOf(CredentialEntry.Authenticate)
    return logins.map { CredentialEntry.Password(it.item.id, it.item.title, it.item.username) } + CredentialEntry.OpenPicker
  }

  /**
   * The entries of a create request: one save entry, of [kind]. A passkey needs the caller to be
   * allowed the rpId (as for a get); a password is saved for any caller. Locked: unlock first.
   */
  fun planCreate(caller: Caller, locked: Boolean, kind: PickKind, rpId: String?): List<CredentialEntry> {
    if (locked) return listOf(CredentialEntry.Authenticate)
    if (kind == PickKind.PASSKEY && (rpId == null || !passkeyAllowed(rpId, caller))) return emptyList()
    return listOf(CredentialEntry.Save(kind))
  }
}
