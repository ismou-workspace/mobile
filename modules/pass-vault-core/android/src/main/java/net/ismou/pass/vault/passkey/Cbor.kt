package net.ismou.pass.vault.passkey

import java.io.ByteArrayOutputStream

/**
 * The CBOR (RFC 8949) encoder the passkeys need, and nothing more: unsigned and negative integers,
 * byte strings, text strings and maps, in definite lengths and the order given (the COSE key and the
 * attestation object are written in the order the web's cborg writes them). Written here, rather
 * than a library, because a passkey needs four item types and the encoder is then checked byte for byte.
 */
object Cbor {
  /** [value]: an [Int] or [Long], a [ByteArray], a [String], or a [Map] (its entries in iteration order). */
  fun encode(value: Any): ByteArray {
    val out = ByteArrayOutputStream()
    write(out, value)
    return out.toByteArray()
  }

  private fun write(out: ByteArrayOutputStream, value: Any) {
    when (value) {
      is Int -> integer(out, value.toLong())
      is Long -> integer(out, value)
      is ByteArray -> {
        head(out, MAJOR_BYTES, value.size.toLong())
        out.write(value)
      }
      is String -> {
        val bytes = value.toByteArray(Charsets.UTF_8)
        head(out, MAJOR_TEXT, bytes.size.toLong())
        out.write(bytes)
      }
      is Map<*, *> -> {
        head(out, MAJOR_MAP, value.size.toLong())
        for ((key, entry) in value) {
          write(out, requireNotNull(key) { "A CBOR map key is never null." })
          write(out, requireNotNull(entry) { "A CBOR map value is never null." })
        }
      }
      else -> throw IllegalArgumentException("Not encodable: ${value::class.java.simpleName}")
    }
  }

  private fun integer(out: ByteArrayOutputStream, value: Long) {
    if (value >= 0) head(out, MAJOR_UNSIGNED, value) else head(out, MAJOR_NEGATIVE, -1L - value)
  }

  /** The initial byte and the argument of a data item: the shortest form that holds it. */
  private fun head(out: ByteArrayOutputStream, major: Int, argument: Long) {
    val initial = major shl 5
    when {
      argument < 24 -> out.write(initial or argument.toInt())
      argument < 0x100 -> {
        out.write(initial or 24)
        out.write(argument.toInt())
      }
      argument < 0x10000 -> {
        out.write(initial or 25)
        out.write((argument shr 8).toInt())
        out.write(argument.toInt())
      }
      argument < 0x100000000L -> {
        out.write(initial or 26)
        for (shift in intArrayOf(24, 16, 8, 0)) out.write((argument shr shift).toInt())
      }
      else -> throw IllegalArgumentException("Too large for this encoder.")
    }
  }

  private const val MAJOR_UNSIGNED = 0
  private const val MAJOR_NEGATIVE = 1
  private const val MAJOR_BYTES = 2
  private const val MAJOR_TEXT = 3
  private const val MAJOR_MAP = 5
}
