package net.ismou.core

/**
 * Scope arithmetic of the device account's authorizations: what a request asks for, what the
 * account already granted, and whether a token or session still lacks a permission (consent).
 * Pure Kotlin, no Android: the JVM tests cover it (`PermissionsTest`).
 */
object Permissions {
  const val OPENID = "openid"
  const val OFFLINE_ACCESS = "offline_access"

  /** The words of a space-separated OAuth scope, each once. */
  fun parse(scope: String?): List<String> =
    scope.orEmpty().split(' ').filter { it.isNotEmpty() }.distinct()

  /** [first], then what [second] adds to it, each once. */
  fun union(first: Collection<String>, second: Collection<String>): List<String> = (first + second).distinct()

  /** What [needed] asks for that [held] doesn't hold, each once. */
  fun missing(needed: Collection<String>, held: Collection<String>): List<String> =
    needed.filter { it !in held }.distinct()

  /** Whether [held] lacks any of [needed]: the person must allow those permissions (consent). */
  fun consentRequired(needed: Collection<String>, held: Collection<String>): Boolean =
    missing(needed, held).isNotEmpty()

  /**
   * The scope of an authorization request: the OpenID scopes, then what the account [granted]
   * before, then what the app [requested] now. A first sign-in (nothing granted, nothing asked)
   * asks for `openid offline_access` only; each app's permissions come on its own consent.
   */
  fun authorizationScope(granted: Collection<String>, requested: Collection<String>): String =
    union(listOf(OPENID, OFFLINE_ACCESS), union(granted, requested)).joinToString(" ")

  /** The permissions of an authorization scope: its OpenID scopes left out. */
  fun permissionsOf(scope: String?): List<String> =
    parse(scope).filter { it != OPENID && it != OFFLINE_ACCESS }
}
