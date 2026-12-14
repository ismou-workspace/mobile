package net.ismou.pass.vault.model

import net.ismou.pass.vault.MalformedException
import org.json.JSONArray
import org.json.JSONObject

/**
 * Reads the fields of a decrypted record the way the web's zod schemas do: an absent field takes its
 * default, a present one must have the right type and size, and anything else makes the record
 * malformed (the item is then left out, as the web leaves it out). Unknown keys are not read here:
 * they stay in the record's `extra` object.
 */
internal object Fields {
  private val DATETIME = Regex("^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(\\.\\d+)?Z$")

  fun isDatetime(value: String): Boolean = DATETIME.matches(value)

  /** A required ISO datetime string, as `z.iso.datetime()` takes it (UTC, `Z`). */
  fun datetime(obj: JSONObject, key: String): String {
    val value = obj.opt(key)
    if (value !is String || !isDatetime(value)) throw MalformedException(key)
    return value
  }

  /** An optional ISO datetime: absent is `null`, present must be a datetime (JSON null is not allowed). */
  fun optionalDatetime(obj: JSONObject, key: String): String? {
    if (!obj.has(key)) return null
    return datetime(obj, key)
  }

  /**
   * A text field of at most [max] UTF-16 units (as JS counts them), defaulting to [default] when absent.
   * [required] means at least one unit.
   */
  fun text(obj: JSONObject, key: String, max: Int, default: String = "", required: Boolean = false): String {
    if (!obj.has(key)) {
      if (required) throw MalformedException(key)
      return default
    }
    val value = obj.opt(key)
    if (value !is String || value.length > max || (required && value.isEmpty())) throw MalformedException(key)
    return value
  }

  fun bool(obj: JSONObject, key: String, default: Boolean): Boolean {
    if (!obj.has(key)) return default
    val value = obj.opt(key)
    if (value !is Boolean) throw MalformedException(key)
    return value
  }

  /** A text that must be present (it may be empty), at most [max] units. */
  fun present(obj: JSONObject, key: String, max: Int): String {
    if (!obj.has(key)) throw MalformedException(key)
    val value = obj.opt(key)
    if (value !is String || value.length > max) throw MalformedException(key)
    return value
  }

  /** A non-negative integer within [min, max], defaulting to [default] when absent. */
  fun int(obj: JSONObject, key: String, min: Int, max: Int, default: Int? = null): Int {
    if (!obj.has(key)) return default ?: throw MalformedException(key)
    val value = obj.opt(key)
    val number = when (value) {
      is Int -> value.toLong()
      is Long -> value
      else -> throw MalformedException(key)
    }
    if (number < min || number > max) throw MalformedException(key)
    return number.toInt()
  }

  /** An array of at most [max] entries, `null` when absent (the caller applies its default). */
  fun array(obj: JSONObject, key: String, max: Int): JSONArray? {
    if (!obj.has(key)) return null
    val value = obj.opt(key)
    if (value !is JSONArray || value.length() > max) throw MalformedException(key)
    return value
  }

  /** An array of strings, each at most [maxEach] units, at most [max] of them; absent is empty. */
  fun stringList(obj: JSONObject, key: String, max: Int, maxEach: Int): List<String> {
    val array = array(obj, key, max) ?: return emptyList()
    return (0 until array.length()).map { index ->
      val value = array.opt(index)
      if (value !is String || value.length > maxEach) throw MalformedException(key)
      value
    }
  }

  fun objects(obj: JSONObject, key: String, max: Int): List<JSONObject> {
    val array = array(obj, key, max) ?: return emptyList()
    return (0 until array.length()).map { index ->
      array.opt(index) as? JSONObject ?: throw MalformedException(key)
    }
  }

  fun objectValue(obj: JSONObject, key: String): JSONObject {
    val value = obj.opt(key)
    return value as? JSONObject ?: throw MalformedException(key)
  }

  /** A copy of the record's unknown keys, deep, so an encode never changes what was read. */
  fun copyOf(obj: JSONObject): JSONObject = JSONObject(obj.toString())
}
