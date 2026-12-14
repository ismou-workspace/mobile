package net.ismou.pass.vault.crypto

import java.util.Locale

/**
 * The recovery key as people keep it: 32 random bytes in Crockford's base32 (no padding), in groups
 * of four separated by dashes (`ABCD-EFGH-…`), 52 characters.
 */
object RecoveryKey {
  private const val ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"
  private const val CHARACTERS = 52
  private const val GROUP = 4

  fun format(bytes: ByteArray): String {
    val text = base32(bytes)
    return text.chunked(GROUP).joinToString("-")
  }

  /**
   * The key typed back, forgiving case, spaces, dashes and the look-alikes (I and L for 1, O for 0).
   * `null` when it can't be one (wrong length, U, a bad padding).
   */
  fun parse(text: String): ByteArray? {
    val cleaned = text
      .uppercase(Locale.ROOT)
      .filter { it in 'A'..'Z' || it in '0'..'9' }
      .replace('I', '1')
      .replace('L', '1')
      .replace('O', '0')
    if (cleaned.length != CHARACTERS || cleaned.contains('U')) return null
    val out = ByteArray(Argon2id.OUTPUT_BYTES)
    var acc = 0
    var bits = 0
    var at = 0
    for (c in cleaned) {
      val value = ALPHABET.indexOf(c)
      if (value < 0) return null
      acc = ((acc shl 5) or value) and 0xfffff
      bits += 5
      if (bits >= 8) {
        bits -= 8
        if (at < out.size) out[at++] = ((acc shr bits) and 0xff).toByte()
      }
    }
    // 52 characters carry 260 bits: 256 of key and 4 of padding, which must be zero.
    if (at != out.size || (acc and ((1 shl bits) - 1)) != 0) return null
    return out
  }

  private fun base32(bytes: ByteArray): String {
    val out = StringBuilder()
    var acc = 0
    var bits = 0
    for (b in bytes) {
      acc = ((acc shl 8) or (b.toInt() and 0xff)) and 0xffffff
      bits += 8
      while (bits >= 5) {
        bits -= 5
        out.append(ALPHABET[(acc shr bits) and 31])
      }
    }
    if (bits > 0) out.append(ALPHABET[(acc shl (5 - bits)) and 31])
    return out.toString()
  }
}
