package net.ismou.core

import org.json.JSONArray
import org.json.JSONObject

/** `<type>:<id>`: an entity named within its provider and owner, a share's `via` for one. */
data class EntityPointer(val type: String, val id: String) {
  override fun toString() = "$type:$id"

  companion object {
    fun parse(json: JSONObject?): EntityPointer? =
      json?.let { EntityPointer(it.getString("type"), it.getString("id")) }
  }
}

/** Where an entity is: its type, the app storing it, the account owning it, its id there. */
data class EntityRef(val type: String, val providerId: String, val ownerId: String, val id: String) {
  /** One string naming it on the device (a sync id, a document id): `provider/owner/id`. */
  fun key(): String = listOf(providerId, ownerId, id).joinToString("/") { escape(it) }

  companion object {
    private fun escape(part: String) = part.replace("%", "%25").replace("/", "%2F")

    private fun unescape(part: String) = part.replace("%2F", "/").replace("%25", "%")

    /** Reads `key()` back, for the given type. */
    fun fromKey(type: String, key: String): EntityRef? {
      val parts = key.split("/")
      if (parts.size != 3) return null
      return EntityRef(type, unescape(parts[0]), unescape(parts[1]), unescape(parts[2]))
    }
  }
}

/** An entity as the core sends it (`Entity`, the envelope): its data is the provider's. */
data class Entity(
  val ref: EntityRef,
  val parent: EntityPointer?,
  val url: String?,
  val createdAt: String?,
  val updatedAt: String?,
  val data: JSONObject,
  /** What the calling account holds on it. */
  val permissions: List<String>,
  /** The share it is reached through, sent back with every call about it. */
  val via: EntityPointer?,
) {
  fun can(permission: String) = permission in permissions

  companion object {
    fun parse(json: JSONObject): Entity {
      val access = json.getJSONObject("access")
      return Entity(
        ref =
          EntityRef(
            json.getString("type"),
            json.getString("providerId"),
            json.getString("ownerId"),
            json.getString("id"),
          ),
        parent = EntityPointer.parse(json.optJSONObject("parent")),
        url = json.optStringOrNull("url"),
        createdAt = json.optStringOrNull("createdAt"),
        updatedAt = json.optStringOrNull("updatedAt"),
        data = json.optJSONObject("data") ?: JSONObject(),
        permissions = access.getJSONArray("permissions").strings(),
        via = EntityPointer.parse(access.optJSONObject("via")),
      )
    }
  }
}

/** An app providing a type, as a list names it (`ProviderSummary`). */
data class ProviderSummary(
  val id: String,
  val name: String,
  val operations: List<String>,
  /** It answered this list. */
  val available: Boolean,
  /** It stores the account's own entities: it takes new ones. */
  val consented: Boolean,
  /** It offers the account something of the type now (a bridge not linked doesn't). */
  val active: Boolean,
  /** `false`: read-only for the account now. */
  val writable: Boolean,
) {
  companion object {
    fun parse(json: JSONObject) =
      ProviderSummary(
        id = json.getString("id"),
        name = json.getString("name"),
        operations = json.getJSONArray("operations").strings(),
        available = json.getBoolean("available"),
        consented = json.getBoolean("consented"),
        active = json.getBoolean("active"),
        writable = json.getBoolean("writable"),
      )
  }
}

/** A list of every provider's entities of a type (`EntityList`). */
data class EntityList(val providers: List<ProviderSummary>, val entities: List<Entity>) {
  companion object {
    fun parse(json: JSONObject) =
      EntityList(
        providers = json.getJSONArray("providers").objects().map(ProviderSummary::parse),
        // One entity whose envelope is off contract never hides the others.
        entities =
          json.getJSONArray("entities").objects().mapNotNull {
            runCatching { Entity.parse(it) }.getOrNull()
          },
      )
  }
}

fun JSONObject.optStringOrNull(name: String): String? =
  if (isNull(name) || !has(name)) null else getString(name)

fun JSONArray.strings(): List<String> = (0 until length()).map { getString(it) }

fun JSONArray.objects(): List<JSONObject> = (0 until length()).map { getJSONObject(it) }
