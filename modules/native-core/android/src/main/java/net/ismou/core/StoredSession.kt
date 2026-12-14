package net.ismou.core

/**
 * An app session kept in the device account's user data: its token, its expiry (ms), and the
 * permissions it was opened for. Its text is `<expiry ms> <permissions, comma-separated or "-"> <token>`.
 */
data class StoredSession(val token: String, val expiresAt: Long, val permissions: List<String>) {
  fun encode(): String = "$expiresAt ${permissions.joinToString(",").ifEmpty { NONE }} $token"

  companion object {
    private const val NONE = "-"

    /** The session of [stored], or `null` when the text is not one (an older format, or none). */
    fun decode(stored: String?): StoredSession? {
      if (stored == null) return null
      val parts = stored.split(' ')
      if (parts.size != 3) return null
      val expiresAt = parts[0].toLongOrNull() ?: return null
      val permissions = if (parts[1] == NONE) emptyList() else parts[1].split(',').filter { it.isNotEmpty() }
      val token = parts[2]
      if (token.isEmpty()) return null
      return StoredSession(token, expiresAt, permissions)
    }

    /** Whether [stored] is a session still valid at [now] that holds every one of [needed]. */
    fun valid(stored: StoredSession?, needed: Collection<String>, now: Long): Boolean =
      stored != null && stored.expiresAt > now && Permissions.missing(needed, stored.permissions).isEmpty()
  }
}
