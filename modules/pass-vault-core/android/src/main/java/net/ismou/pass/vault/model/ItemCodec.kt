package net.ismou.pass.vault.model

import net.ismou.pass.vault.MalformedException
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject

/**
 * An item's JSON, as `ItemContentSchema` (items.ts) reads and writes it: the same keys, defaults and
 * limits. [decode] keeps the keys it doesn't know in `extra`; [encode] writes its fields over a copy
 * of them, so a newer client's fields survive.
 */
object ItemCodec {
  private const val TEXT_MAX = 500
  private const val NOTE_MAX = 50_000
  private const val FIELDS_MAX = 100
  private const val PASSKEYS_MAX = 20
  private const val URLS_MAX = 50
  private const val HISTORY_MAX = 10
  private const val URL_MAX = 2_000

  /** The item's content. Throws [MalformedException] when it isn't what Pass writes. */
  fun decode(json: String): ItemContent {
    val o = try {
      JSONObject(json)
    } catch (error: JSONException) {
      throw MalformedException("item")
    }
    val common = common(o)
    val extra = Fields.copyOf(o)
    return when (Fields.text(o, "type", 16, required = true)) {
      ItemType.LOGIN.wire -> LoginContent(
        common = common,
        username = Fields.text(o, "username", 500),
        email = Fields.text(o, "email", 500),
        password = Fields.text(o, "password", 1_000),
        totp = Fields.text(o, "totp", 2_000),
        urls = Fields.stringList(o, "urls", URLS_MAX, URL_MAX),
        passkeys = Fields.objects(o, "passkeys", PASSKEYS_MAX).map(::passkey),
        passwordHistory = Fields.objects(o, "passwordHistory", HISTORY_MAX).map(::passwordHistory),
        extra = extra,
      )
      ItemType.CARD.wire -> CardContent(
        common = common,
        holder = Fields.text(o, "holder", 200),
        number = Fields.text(o, "number", 40),
        expiryMonth = Fields.text(o, "expiryMonth", 2),
        expiryYear = Fields.text(o, "expiryYear", 4),
        code = Fields.text(o, "code", 10),
        pin = Fields.text(o, "pin", 12),
        extra = extra,
      )
      ItemType.IDENTITY.wire -> IdentityContent(
        common = common,
        firstName = Fields.text(o, "firstName", 200),
        middleName = Fields.text(o, "middleName", 200),
        lastName = Fields.text(o, "lastName", 200),
        email = Fields.text(o, "email", 500),
        phone = Fields.text(o, "phone", 100),
        company = Fields.text(o, "company", 200),
        address1 = Fields.text(o, "address1", 500),
        address2 = Fields.text(o, "address2", 500),
        city = Fields.text(o, "city", 200),
        postalCode = Fields.text(o, "postalCode", 50),
        state = Fields.text(o, "state", 200),
        country = Fields.text(o, "country", 200),
        extra = extra,
      )
      ItemType.NOTE.wire -> NoteContent(common = common, extra = extra)
      else -> throw MalformedException("item type")
    }
  }

  /** The item's JSON: its fields over a copy of its unknown keys. */
  fun encode(content: ItemContent): String {
    val o = Fields.copyOf(content.extra)
    o.put("type", content.type.wire)
    putCommon(o, content.common)
    when (content) {
      is LoginContent -> {
        o.put("username", content.username)
        o.put("email", content.email)
        o.put("password", content.password)
        o.put("totp", content.totp)
        o.put("urls", JSONArray(content.urls))
        o.put("passkeys", JSONArray(content.passkeys.map { passkeyJson(it) }))
        o.put("passwordHistory", JSONArray(content.passwordHistory.map { historyJson(it) }))
      }
      is CardContent -> {
        o.put("holder", content.holder)
        o.put("number", content.number)
        o.put("expiryMonth", content.expiryMonth)
        o.put("expiryYear", content.expiryYear)
        o.put("code", content.code)
        o.put("pin", content.pin)
      }
      is IdentityContent -> {
        o.put("firstName", content.firstName)
        o.put("middleName", content.middleName)
        o.put("lastName", content.lastName)
        o.put("email", content.email)
        o.put("phone", content.phone)
        o.put("company", content.company)
        o.put("address1", content.address1)
        o.put("address2", content.address2)
        o.put("city", content.city)
        o.put("postalCode", content.postalCode)
        o.put("state", content.state)
        o.put("country", content.country)
      }
      is NoteContent -> Unit
    }
    return o.toString()
  }

  private fun common(o: JSONObject) = Common(
    title = Fields.text(o, "title", TEXT_MAX),
    note = Fields.text(o, "note", NOTE_MAX),
    favorite = Fields.bool(o, "favorite", false),
    lastUsedAt = Fields.optionalDatetime(o, "lastUsedAt"),
    fields = Fields.objects(o, "fields", FIELDS_MAX).map(::customField),
  )

  private fun putCommon(o: JSONObject, common: Common) {
    o.put("title", common.title)
    o.put("note", common.note)
    o.put("favorite", common.favorite)
    if (common.lastUsedAt != null) o.put("lastUsedAt", common.lastUsedAt) else o.remove("lastUsedAt")
    o.put("fields", JSONArray(common.fields.map { customFieldJson(it) }))
  }

  private fun customField(o: JSONObject): CustomField {
    val kind = Fields.text(o, "kind", 16, default = CustomFieldKind.TEXT.wire)
    return CustomField(
      id = Fields.text(o, "id", 64, required = true),
      kind = CustomFieldKind.entries.firstOrNull { it.wire == kind } ?: throw MalformedException("kind"),
      label = Fields.text(o, "label", 200),
      value = Fields.text(o, "value", 10_000),
      extra = Fields.copyOf(o),
    )
  }

  private fun customFieldJson(field: CustomField): JSONObject {
    val o = Fields.copyOf(field.extra)
    o.put("id", field.id)
    o.put("kind", field.kind.wire)
    o.put("label", field.label)
    o.put("value", field.value)
    return o
  }

  private fun passwordHistory(o: JSONObject) = PasswordHistoryEntry(
    password = Fields.present(o, "password", 1_000),
    changedAt = Fields.datetime(o, "changedAt"),
    extra = Fields.copyOf(o),
  )

  private fun historyJson(entry: PasswordHistoryEntry): JSONObject {
    val o = Fields.copyOf(entry.extra)
    o.put("password", entry.password)
    o.put("changedAt", entry.changedAt)
    return o
  }

  private fun passkey(o: JSONObject) = Passkey(
    credentialId = Fields.text(o, "credentialId", 1_400, required = true),
    rpId = Fields.text(o, "rpId", 253, required = true),
    rpName = Fields.text(o, "rpName", 200),
    userHandle = Fields.text(o, "userHandle", 200),
    userName = Fields.text(o, "userName", 200),
    userDisplayName = Fields.text(o, "userDisplayName", 200),
    privateKey = Fields.text(o, "privateKey", 2_000, required = true),
    algorithm = Fields.int(o, "algorithm", -7, -7, default = -7),
    counter = Fields.int(o, "counter", 0, Int.MAX_VALUE, default = 0),
    createdAt = Fields.datetime(o, "createdAt"),
    extra = Fields.copyOf(o),
  )

  private fun passkeyJson(passkey: Passkey): JSONObject {
    val o = Fields.copyOf(passkey.extra)
    o.put("credentialId", passkey.credentialId)
    o.put("rpId", passkey.rpId)
    o.put("rpName", passkey.rpName)
    o.put("userHandle", passkey.userHandle)
    o.put("userName", passkey.userName)
    o.put("userDisplayName", passkey.userDisplayName)
    o.put("privateKey", passkey.privateKey)
    o.put("algorithm", passkey.algorithm)
    o.put("counter", passkey.counter)
    o.put("createdAt", passkey.createdAt)
    return o
  }

}
