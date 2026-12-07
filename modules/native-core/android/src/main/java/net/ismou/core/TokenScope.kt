package net.ismou.core

/**
 * What an access token is for: each Ismou app gets tokens limited to what it uses, all minted
 * from the one refresh token of the device account (OAuth lets a refresh narrow the scope). The
 * name is the `authTokenType` asked of `AccountManager`.
 *
 * A scope with an [audience] is an app's own API rather than the core's: its token is an app
 * token, the core's token of [permissions] exchanged for one the app accepts (`APP_TOKEN`).
 */
enum class TokenScope(
  val authTokenType: String,
  val permissions: List<String>,
  val audience: String? = null,
) {
  DRIVE(
    "drive",
    listOf("account:read", "directory:read", "drive.item:read", "drive.item:write", "drive.item:share"),
  ),
  CALENDAR(
    "calendar",
    listOf(
      "account:read",
      "calendar.calendar:read",
      "calendar.calendar:write",
      "calendar.event:read",
      "calendar.event:write",
      // The birthdays of the contacts, as a calendar.
      "contacts.contact:read",
    ),
  ),
  CONTACTS("contacts", listOf("account:read", "contacts.contact:read", "contacts.contact:write")),

  /** Artemis's API: the core's token only stands for the account in the exchange. */
  ARTEMIS("artemis", listOf("account:read"), audience = "artemis");

  companion object {
    fun fromAuthTokenType(type: String?): TokenScope? = entries.firstOrNull { it.authTokenType == type }

    /** Everything the client asks for at sign-in: what every app will ever narrow down from. */
    val ALL: List<String> = entries.flatMap { it.permissions }.distinct()
  }
}
