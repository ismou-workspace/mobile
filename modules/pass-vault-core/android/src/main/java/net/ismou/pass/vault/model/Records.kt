package net.ismou.pass.vault.model

import net.ismou.pass.vault.MalformedException
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject

/** What a vault holds, decrypted (`VaultContentSchema`): a name and a colour, with fallbacks for a bad one. */
data class VaultContent(
  val name: String = DEFAULT_NAME,
  val color: String = DEFAULT_COLOR,
  val extra: JSONObject = JSONObject(),
) {
  companion object {
    const val DEFAULT_NAME = "Vault"
    /** The design system's tints (`TINTS` in the contracts). */
    const val DEFAULT_COLOR = "lilac"
    val COLORS = listOf("blue", "coral", "mint", "butter", "peach", "lilac")
  }
}

/** A password the device generated and that was used, remembered (`GeneratedPasswordSchema`). */
data class GeneratedPassword(
  val password: String,
  val createdAt: String,
  val site: String = "",
  val extra: JSONObject = JSONObject(),
)

/**
 * The account's settings, decrypted (`SettingsContentSchema`). The generator's options stay in
 * `extra` as read: this client doesn't model them yet, and keeps them intact.
 */
data class SettingsContent(
  val signUpEmail: String = "",
  val neverSave: List<String> = emptyList(),
  val siteIcons: Boolean = true,
  /** Android packages never offered to save ([neverSave] holds the sites). */
  val neverSaveApps: List<String> = emptyList(),
  val generatorHistory: List<GeneratedPassword> = emptyList(),
  val extra: JSONObject = JSONObject(),
)

/** The record codecs of the vault and the settings: JSON in, JSON out, the unknown keys kept. */
object RecordCodec {
  private const val GENERATOR_HISTORY_MAX = 20

  fun decodeVault(json: String): VaultContent {
    val o = parse(json)
    val name = o.opt("name").let { value ->
      (value as? String)?.trim()?.takeIf { it.isNotEmpty() && it.length <= 100 } ?: VaultContent.DEFAULT_NAME
    }
    val color = (o.opt("color") as? String)?.takeIf { it in VaultContent.COLORS } ?: VaultContent.DEFAULT_COLOR
    return VaultContent(name = name, color = color, extra = Fields.copyOf(o))
  }

  fun encodeVault(content: VaultContent): String {
    val o = Fields.copyOf(content.extra)
    o.put("name", content.name.trim())
    o.put("color", content.color)
    return o.toString()
  }

  fun decodeSettings(json: String): SettingsContent {
    val o = parse(json)
    return SettingsContent(
      signUpEmail = Fields.text(o, "signUpEmail", 500),
      neverSave = Fields.stringList(o, "neverSave", 1_000, 253),
      siteIcons = Fields.bool(o, "siteIcons", true),
      neverSaveApps = Fields.stringList(o, "neverSaveApps", 1_000, 255),
      generatorHistory = Fields.objects(o, "generatorHistory", GENERATOR_HISTORY_MAX).map { entry ->
        GeneratedPassword(
          password = Fields.present(entry, "password", 1_000),
          createdAt = Fields.datetime(entry, "createdAt"),
          site = Fields.text(entry, "site", 500),
          extra = Fields.copyOf(entry),
        )
      },
      extra = Fields.copyOf(o),
    )
  }

  fun encodeSettings(content: SettingsContent): String {
    val o = Fields.copyOf(content.extra)
    o.put("signUpEmail", content.signUpEmail)
    o.put("neverSave", JSONArray(content.neverSave))
    o.put("siteIcons", content.siteIcons)
    o.put("neverSaveApps", JSONArray(content.neverSaveApps))
    o.put(
      "generatorHistory",
      JSONArray(
        content.generatorHistory.map { entry ->
          val history = Fields.copyOf(entry.extra)
          history.put("password", entry.password)
          history.put("createdAt", entry.createdAt)
          history.put("site", entry.site)
          history
        },
      ),
    )
    return o.toString()
  }

  private fun parse(json: String): JSONObject = try {
    JSONObject(json)
  } catch (error: JSONException) {
    throw MalformedException("record")
  }
}
