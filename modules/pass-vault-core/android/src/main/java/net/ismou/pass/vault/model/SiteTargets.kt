package net.ismou.pass.vault.model

/**
 * What matching and the fill planners read of an item: its kind, title, login username and addresses,
 * and whether it is in the trash. A decrypted item has them all; so has its entry in the suggestion
 * index (which holds no more than these), so a locked plan and an unlocked one run the same code.
 */
interface SiteTargets {
  val id: String
  val kind: ItemType
  val title: String

  /** A login's username (`""` for the other kinds). */
  val username: String

  /** A login's addresses: `https://…`, or `androidapp://<package>`. Empty for the other kinds. */
  val urls: List<String>
  val isTrashed: Boolean
}
