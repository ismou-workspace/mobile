package net.ismou.pass.vault.crypto

import net.ismou.pass.vault.MalformedException
import java.io.ByteArrayOutputStream

/**
 * Base64url without padding (RFC 4648 section 5), the wire form of salts, blobs and keys. Written
 * out rather than taken from `java.util.Base64`, which Android only has from API 26.
 */
object Base64Url {
  private const val ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"

  fun encode(bytes: ByteArray): String {
    val out = StringBuilder((bytes.size * 4 + 2) / 3)
    var i = 0
    while (i + 2 < bytes.size) {
      val n = ((bytes[i].toInt() and 0xff) shl 16) or
        ((bytes[i + 1].toInt() and 0xff) shl 8) or
        (bytes[i + 2].toInt() and 0xff)
      out.append(ALPHABET[(n shr 18) and 63])
      out.append(ALPHABET[(n shr 12) and 63])
      out.append(ALPHABET[(n shr 6) and 63])
      out.append(ALPHABET[n and 63])
      i += 3
    }
    when (bytes.size - i) {
      1 -> {
        val n = (bytes[i].toInt() and 0xff) shl 16
        out.append(ALPHABET[(n shr 18) and 63])
        out.append(ALPHABET[(n shr 12) and 63])
      }
      2 -> {
        val n = ((bytes[i].toInt() and 0xff) shl 16) or ((bytes[i + 1].toInt() and 0xff) shl 8)
        out.append(ALPHABET[(n shr 18) and 63])
        out.append(ALPHABET[(n shr 12) and 63])
        out.append(ALPHABET[(n shr 6) and 63])
      }
    }
    return out.toString()
  }

  /** Decodes canonical base64url without padding; anything else is a [MalformedException]. */
  fun decode(text: String): ByteArray {
    if (text.length % 4 == 1) throw MalformedException("base64url")
    val out = ByteArrayOutputStream(text.length * 3 / 4)
    var acc = 0
    var bits = 0
    for (c in text) {
      val value = ALPHABET.indexOf(c)
      if (value < 0) throw MalformedException("base64url")
      acc = ((acc shl 6) or value) and 0xffffff
      bits += 6
      if (bits >= 8) {
        bits -= 8
        out.write((acc shr bits) and 0xff)
      }
    }
    // The bits left over are padding: they must be zero, as a canonical encoder writes them.
    if (acc and ((1 shl bits) - 1) != 0) throw MalformedException("base64url")
    return out.toByteArray()
  }
}
