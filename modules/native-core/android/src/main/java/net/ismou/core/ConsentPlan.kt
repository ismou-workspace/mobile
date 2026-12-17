package net.ismou.core

/**
 * What the Ismou app does when an app sends the person to it for a permission (`ConsentActivity`):
 * the decision and the validation of what the request names. Pure Kotlin, no Android: the JVM tests
 * cover it (`ConsentPlanTest`).
 */
object ConsentPlan {
  sealed interface Decision {
    /** Nothing to ask: the account allows what is asked already. Return to the app at once. */
    object AlreadyGranted : Decision

    /** No account yet: the first sign-in, in the Ismou app, which asks for the scope too. */
    object SignIn : Decision

    /** The account must allow [scope]'s permissions: the consent, in the browser. */
    data class Authorize(val scope: TokenScope) : Decision
  }

  /**
   * The decision for a request: [hasAccount] tells whether the device has an Ismou account, [granted]
   * are the permissions it allowed so far, and [scope] is the permission the app asks for, if any.
   */
  fun decide(hasAccount: Boolean, granted: Collection<String>, scope: TokenScope?): Decision =
    when {
      !hasAccount -> Decision.SignIn
      scope == null -> Decision.AlreadyGranted
      Permissions.missing(scope.permissions, granted).isEmpty() -> Decision.AlreadyGranted
      else -> Decision.Authorize(scope)
    }

  /** The app to go back to, when it is one of the Ismou apps (the allow-list); otherwise none. */
  fun returnTo(packageName: String?): String? = packageName?.takeIf { it in IsmouApps.APP_PACKAGES }

  /** The scope a request names (its `authTokenType`), when it is a known one. */
  fun scopeOf(authTokenType: String?): TokenScope? = TokenScope.fromAuthTokenType(authTokenType)
}
