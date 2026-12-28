package net.ismou.pass.autofill

import java.util.UUID

/** A login the person typed and asked to save. No `toString`: a password must not reach a log. */
internal class TypedLogin(val caller: Caller, val username: String, val password: String)

/**
 * The login to save once the vault is unlocked. It lives in this process's memory only, never in an
 * intent (which carries its id) nor on disk; one at a time, dropped after [LIFETIME_MS] at most.
 */
internal object PendingSaves {
  const val LIFETIME_MS = 5 * 60 * 1000L

  private class Held(val id: String, val login: TypedLogin)

  private var held: Held? = null

  /** Holds [login], in place of the one before it. Its id. */
  @Synchronized
  fun hold(login: TypedLogin): String {
    val id = UUID.randomUUID().toString()
    held = Held(id, login)
    return id
  }

  /** The login held as [id], held no more; `null` when it was dropped or replaced. */
  @Synchronized
  fun take(id: String): TypedLogin? {
    val found = held?.takeIf { it.id == id } ?: return null
    held = null
    return found.login
  }
}
