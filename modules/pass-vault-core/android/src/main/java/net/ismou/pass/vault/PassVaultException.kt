package net.ismou.pass.vault

/**
 * What the vault reports. Messages never carry a secret (no password, key, PIN or decrypted text):
 * they are fixed sentences, the way Pass' clients word them.
 */
open class PassVaultException(message: String, cause: Throwable? = null) : Exception(message, cause)

/** The master password is wrong: the vault key it wraps doesn't open. */
class WrongPasswordException : PassVaultException("The master password is wrong.")

/** The recovery key is malformed or not this vault's. */
class WrongRecoveryKeyException : PassVaultException("The recovery key is wrong.")

/** A PIN is wrong, or the server forgot the device's PIN after too many wrong tries. */
class WrongPinException(forgotten: Boolean) :
  PassVaultException(if (forgotten) "The PIN was forgotten: unlock with the master password." else "The PIN is wrong.")

/** Something stored could not be decrypted with the key and what it is bound to. */
class DecryptionException : PassVaultException("Something stored could not be decrypted.")

/** A record that isn't what Pass writes: its shape or its sizes. [what] names the field, never a value. */
class MalformedException(what: String) : PassVaultException("A stored record is malformed: $what.")

/** The vault asks for a key derivation weaker than Pass allows, or costlier than a device accepts. */
class WeakKdfException : PassVaultException("The vault asks for a key derivation weaker than Pass allows.")

/** The vault is locked: unlock it first. */
class LockedException : PassVaultException("The vault is locked.")

/** Pass refused the session, even with a renewed token. */
class UnauthorizedException : PassVaultException("Pass refused the session: sign in again.")

/** A write named a revision that is no longer the stored one (409): read it again, then write. */
class RevisionConflictException :
  PassVaultException("It changed elsewhere since it was read: read it again.")

/** Pass answered with an error status (409 on a create: the id exists, and the like). */
class PassApiException(val status: Int, message: String) : PassVaultException(message)

/** The transport failed before an answer (no network, a timeout, a refused TLS). */
class PassUnreachableException(cause: Throwable) :
  PassVaultException("Pass could not be reached.", cause)
