package net.ismou.core

/** The Ismou apps of the device, as they know each other. */
object IsmouApps {
  /** The Ismou app: it alone signs the account in and out (`apps/ismou`). */
  const val HUB_PACKAGE = "net.ismou.workspace"

  /** Intent extra: the app to come back to once the Ismou app is done with what it was asked. */
  const val EXTRA_RETURN_TO = "net.ismou.RETURN_TO"

  /**
   * Intent extra: the [TokenScope] (its `authTokenType`) the app needs a permission for, when it
   * sent the person here to allow it (`openIsmou(scope)`).
   */
  const val EXTRA_SCOPE = "net.ismou.SCOPE"

  /** The apps the Ismou app may send the person back to: its own sibling apps, nothing else. */
  val APP_PACKAGES = setOf("net.ismou.artemis", "net.ismou.contacts", "net.ismou.pass")
}
