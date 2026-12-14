package net.ismou.core

/**
 * What an access token is for: each Ismou app gets tokens limited to what it uses, all minted
 * from the one refresh token of the device account (OAuth lets a refresh narrow the scope). The
 * name is the `authTokenType` asked of `AccountManager`.
 *
 * A scope with an [audience] is an app's own API rather than the core's: its token is that of
 * the account's session at the app, opened with a session code the core gives for its token of
 * [permissions] (`NATIVE_SESSION`). The app's server then calls the core for the account itself.
 */
enum class TokenScope(
  val authTokenType: String,
  val permissions: List<String>,
  val audience: String? = null,
) {
  /** Artemis's API: the core's token only stands for the account in the exchange. */
  ARTEMIS("artemis", listOf("account:read"), audience = "artemis"),

  /** Who the account is, and whether its sign-in still holds: what the Ismou app itself asks. */
  ACCOUNT("account", listOf("account:read")),

  /** The contacts of the account, synced with the device's: read and changed through the core. */
  CONTACTS("contacts", listOf("contacts.contact:read", "contacts.contact:write"));

  companion object {
    fun fromAuthTokenType(type: String?): TokenScope? = entries.firstOrNull { it.authTokenType == type }

    /** Everything the client asks for at sign-in: what every app will ever narrow down from. */
    val ALL: List<String> = entries.flatMap { it.permissions }.distinct()
  }
}
