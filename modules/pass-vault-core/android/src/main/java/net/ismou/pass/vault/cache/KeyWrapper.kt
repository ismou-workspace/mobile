package net.ismou.pass.vault.cache

/**
 * Wraps bytes for local persistence (the vault key, only when the caller chooses to keep it).
 * [KeystoreKeyWrapper] is the Android one; tests use a JVM double. The wrapped form is opaque.
 */
interface KeyWrapper {
  fun wrap(plain: ByteArray): ByteArray

  /** The original bytes, or throws (the key was lost, the wrapped form is damaged). */
  fun unwrap(wrapped: ByteArray): ByteArray
}
