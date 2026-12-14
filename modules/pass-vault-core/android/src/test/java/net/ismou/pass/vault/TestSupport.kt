package net.ismou.pass.vault

import org.json.JSONObject

/** Test resources: the canonical vectors and the generated matching and passkey vectors. */
internal object TestSupport {
  fun resource(name: String): JSONObject {
    val stream = checkNotNull(TestSupport::class.java.classLoader?.getResourceAsStream(name)) { "Missing $name" }
    return JSONObject(stream.use { it.readBytes().toString(Charsets.UTF_8) })
  }

  fun hex(text: String): ByteArray = ByteArray(text.length / 2) { text.substring(it * 2, it * 2 + 2).toInt(16).toByte() }

  fun toHex(bytes: ByteArray): String = bytes.joinToString("") { "%02x".format(it.toInt() and 0xff) }

  /** A fixed ISO instant for records the tests build. */
  const val NOW = "2026-12-01T10:00:00.000Z"
}
