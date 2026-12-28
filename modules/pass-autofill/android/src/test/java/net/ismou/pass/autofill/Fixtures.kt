package net.ismou.pass.autofill

import net.ismou.pass.vault.model.CardContent
import net.ismou.pass.vault.model.Common
import net.ismou.pass.vault.model.DecryptedItem
import net.ismou.pass.vault.model.IdentityContent
import net.ismou.pass.vault.model.LoginContent
import net.ismou.pass.vault.model.NoteContent
import net.ismou.pass.vault.model.Passkey

/** Plain items for the tests: the same shapes the vault decrypts to. */
internal object Fixtures {
  const val NOW = "2026-12-14T10:00:00.000Z"

  fun login(
    id: String,
    title: String,
    vararg urls: String,
    username: String = "",
    password: String = "",
    email: String = "",
    passkeys: List<Passkey> = emptyList(),
    trashed: Boolean = false,
  ) = item(
    id,
    LoginContent(
      common = Common(title = title),
      username = username,
      password = password,
      email = email,
      urls = urls.toList(),
      passkeys = passkeys,
    ),
    trashed,
  )

  fun card(id: String, title: String, number: String, holder: String = "", month: String = "", year: String = "", code: String = "") =
    item(id, CardContent(common = Common(title = title), holder = holder, number = number, expiryMonth = month, expiryYear = year, code = code), false)

  fun identity(id: String, title: String, first: String = "", last: String = "", email: String = "") =
    item(id, IdentityContent(common = Common(title = title), firstName = first, lastName = last, email = email), false)

  fun note(id: String, title: String) = item(id, NoteContent(common = Common(title = title)), false)

  fun passkey(rpId: String, credentialId: String = "cred-$rpId", userName: String = "ada") = Passkey(
    credentialId = credentialId,
    rpId = rpId,
    userHandle = "dXNlcg",
    userName = userName,
    privateKey = "cHJpdmF0ZQ",
    createdAt = NOW,
  )

  fun web(host: String = "example.com") = Caller.Web("com.android.chrome", "https", host)

  private fun item(id: String, content: net.ismou.pass.vault.model.ItemContent, trashed: Boolean) = DecryptedItem(
    id = id,
    vaultId = "vault",
    revision = 0,
    trashedAt = if (trashed) NOW else null,
    createdAt = NOW,
    updatedAt = NOW,
    content = content,
  )
}
