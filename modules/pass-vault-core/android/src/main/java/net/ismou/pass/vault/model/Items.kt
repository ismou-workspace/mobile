package net.ismou.pass.vault.model

import org.json.JSONObject

/*
 * What an item holds, decrypted. Each record keeps `extra`: the keys this client doesn't know, as
 * they were read, so an item written by a newer client keeps its fields when this one saves it.
 */

enum class ItemType(val wire: String) {
  LOGIN("login"),
  CARD("card"),
  IDENTITY("identity"),
  NOTE("note"),
}

enum class CustomFieldKind(val wire: String) {
  TEXT("text"),
  HIDDEN("hidden"),
  TOTP("totp"),
}

/** A field people add to an item: a text, a hidden value, a second-factor secret. */
data class CustomField(
  val id: String,
  val kind: CustomFieldKind = CustomFieldKind.TEXT,
  val label: String = "",
  val value: String = "",
  val extra: JSONObject = JSONObject(),
)

/** A password the login had before, and when it stopped being the password. */
data class PasswordHistoryEntry(
  val password: String,
  val changedAt: String,
  val extra: JSONObject = JSONObject(),
)

/**
 * A passkey (WebAuthn, ES256) Pass made for a site, as an authenticator keeps it. `privateKey` is
 * PKCS#8 in base64url; the key never leaves the vault except to sign for its site.
 */
data class Passkey(
  val credentialId: String,
  val rpId: String,
  val rpName: String = "",
  val userHandle: String = "",
  val userName: String = "",
  val userDisplayName: String = "",
  val privateKey: String,
  val algorithm: Int = -7,
  val counter: Int = 0,
  val createdAt: String,
  val extra: JSONObject = JSONObject(),
)

/** What every item holds, whatever its type. */
data class Common(
  val title: String = "",
  val note: String = "",
  val favorite: Boolean = false,
  /** When a device last filled or copied it: what the lists sort by. */
  val lastUsedAt: String? = null,
  val fields: List<CustomField> = emptyList(),
)

/**
 * An item's content. The data classes compare by their fields, except `extra`, which is a
 * [JSONObject] (compared by identity): compare the fields you care about.
 */
sealed class ItemContent {
  abstract val type: ItemType
  abstract val common: Common
  abstract val extra: JSONObject
}

data class LoginContent(
  override val common: Common = Common(),
  val username: String = "",
  val email: String = "",
  val password: String = "",
  /** A second-factor secret: an `otpauth://` URI, or its base32 secret alone. */
  val totp: String = "",
  /** The addresses it signs in to: `https://…`, or `androidapp://<package>` for an app. */
  val urls: List<String> = emptyList(),
  val passkeys: List<Passkey> = emptyList(),
  val passwordHistory: List<PasswordHistoryEntry> = emptyList(),
  override val extra: JSONObject = JSONObject(),
) : ItemContent() {
  override val type: ItemType get() = ItemType.LOGIN
}

data class CardContent(
  override val common: Common = Common(),
  val holder: String = "",
  val number: String = "",
  /** `01`…`12`, or empty. */
  val expiryMonth: String = "",
  /** Four digits, or empty. */
  val expiryYear: String = "",
  val code: String = "",
  val pin: String = "",
  override val extra: JSONObject = JSONObject(),
) : ItemContent() {
  override val type: ItemType get() = ItemType.CARD
}

data class IdentityContent(
  override val common: Common = Common(),
  val firstName: String = "",
  val middleName: String = "",
  val lastName: String = "",
  val email: String = "",
  val phone: String = "",
  val company: String = "",
  val address1: String = "",
  val address2: String = "",
  val city: String = "",
  val postalCode: String = "",
  val state: String = "",
  val country: String = "",
  override val extra: JSONObject = JSONObject(),
) : ItemContent() {
  override val type: ItemType get() = ItemType.IDENTITY
}

data class NoteContent(
  override val common: Common = Common(),
  override val extra: JSONObject = JSONObject(),
) : ItemContent() {
  override val type: ItemType get() = ItemType.NOTE
}

/** A decrypted item, with what the server knows of it. */
data class DecryptedItem(
  override val id: String,
  val vaultId: String,
  val revision: Int,
  val trashedAt: String?,
  val createdAt: String,
  val updatedAt: String,
  val content: ItemContent,
) : SiteTargets {
  /** The instant the lists sort by: the latest use, else the latest change. */
  val lastActivity: String get() = content.common.lastUsedAt ?: updatedAt

  override val kind: ItemType get() = content.type
  override val title: String get() = content.common.title
  override val username: String get() = (content as? LoginContent)?.username.orEmpty()
  override val urls: List<String> get() = (content as? LoginContent)?.urls.orEmpty()
  override val isTrashed: Boolean get() = trashedAt != null
}
