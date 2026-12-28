package net.ismou.notifications

/** A notification as the core lists it (`GET /api/notifications`). */
data class Notice(
  val id: String,
  val appId: String,
  val appName: String,
  val title: String,
  val body: String,
  val url: String,
  val tag: String?,
  val createdAt: Long,
  val read: Boolean,
) {
  /** What Android knows it by: a later one of the same app and tag replaces it. */
  val key: String get() = "$appId:${tag ?: id}"
}

/** A notification this phone shows, or showed. */
data class Posted(val id: String, val key: String)

/** What is kept between two looks: how recent the newest one seen was, and what is on screen. */
data class Shown(val newest: Long?, val posted: List<Posted>)

/** What a look does: what to show, how many more there are, what to take away. */
data class Plan(val show: List<Notice>, val others: Int, val withdraw: List<String>, val state: Shown)

object NotificationPlan {
  /** Most notifications shown at once; the rest are only counted. */
  const val AT_ONCE = 10

  fun of(answer: List<Notice>, shown: Shown): Plan {
    val newest = maxOf(shown.newest ?: 0, answer.maxOfOrNull { it.createdAt } ?: 0)
    // What was there before notifications were switched on isn't shown.
    val since = shown.newest ?: return Plan(emptyList(), 0, emptyList(), Shown(newest, emptyList()))
    val unread = answer.filter { !it.read }
    val fresh =
      unread
        .filter { it.createdAt > since }
        .sortedByDescending { it.createdAt }
        .distinctBy { it.key }
    val show = fresh.take(AT_ONCE)
    val replaced = show.map { it.key }.toSet()
    // Read elsewhere, or taken back by its app.
    val standing = unread.map { it.id }.toSet()
    val (kept, gone) =
      shown.posted.filter { it.key !in replaced }.partition { it.id in standing }
    return Plan(
      show = show,
      others = fresh.size - show.size,
      withdraw = gone.map { it.key },
      state = Shown(newest, kept + show.map { Posted(it.id, it.key) }),
    )
  }
}
