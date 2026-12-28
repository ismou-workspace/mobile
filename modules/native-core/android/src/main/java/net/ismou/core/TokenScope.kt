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
  /** Artemis, the core's assistant: its API is the core's, reached with this token. */
  ARTEMIS("artemis", listOf("account:read", "artemis:use")),

  /** Who the account is, and whether its sign-in still holds: what the Ismou app itself asks. */
  ACCOUNT("account", listOf("account:read")),

  /** The contacts of the account, synced with the device's: read and changed through the core. */
  CONTACTS("contacts", listOf("contacts.contact:read", "contacts.contact:write")),

  /** Contacts' own API: the phone tells it how its sync goes. */
  CONTACTS_APP("contacts-app", listOf("account:read"), audience = "contacts"),

  /** Pass's own API: the vault is Pass's data, the account is all Pass needs from the core. */
  PASS("pass", listOf("account:read"), audience = "pass");

  companion object {
    fun fromAuthTokenType(type: String?): TokenScope? = entries.firstOrNull { it.authTokenType == type }
  }
}
