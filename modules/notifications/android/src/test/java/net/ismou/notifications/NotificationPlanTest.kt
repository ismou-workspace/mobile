package net.ismou.notifications

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Test

class NotificationPlanTest {
  private fun notice(id: String, at: Long, tag: String? = null, read: Boolean = false) =
    Notice(id, "mail", "Mail", "Title $id", "Body", "https://ismou.example", tag, at, read)

  @Test
  fun `the first look shows nothing of what was there`() {
    val plan = NotificationPlan.of(listOf(notice("a", 10), notice("b", 20)), Shown(null, emptyList()))
    assertEquals(emptyList<Notice>(), plan.show)
    assertEquals(Shown(20, emptyList()), plan.state)
  }

  @Test
  fun `then the unread and newer ones are shown, newest first`() {
    val answer = listOf(notice("old", 10), notice("a", 30), notice("b", 40), notice("seen", 50, read = true))
    val plan = NotificationPlan.of(answer, Shown(20, emptyList()))
    assertEquals(listOf("b", "a"), plan.show.map { it.id })
    assertEquals(50L, plan.state.newest)
  }

  @Test
  fun `one with the same tag replaces the first`() {
    val before = Shown(10, listOf(Posted("a", "mail:inbox")))
    val plan = NotificationPlan.of(listOf(notice("a", 10, "inbox"), notice("b", 20, "inbox")), before)
    assertEquals(listOf("mail:inbox"), plan.show.map { it.key })
    assertEquals(emptyList<String>(), plan.withdraw)
    assertEquals(listOf(Posted("b", "mail:inbox")), plan.state.posted)
  }

  @Test
  fun `beyond ten the rest are counted`() {
    val answer = (1..14).map { notice("n$it", it.toLong()) }
    val plan = NotificationPlan.of(answer, Shown(0, emptyList()))
    assertEquals(NotificationPlan.AT_ONCE, plan.show.size)
    assertEquals(4, plan.others)
    assertEquals("n14", plan.show.first().id)
  }

  @Test
  fun `what was read elsewhere or taken back is withdrawn`() {
    val before = Shown(20, listOf(Posted("a", "mail:a"), Posted("gone", "mail:gone"), Posted("c", "mail:c")))
    val plan = NotificationPlan.of(listOf(notice("a", 10, read = true), notice("c", 20)), before)
    assertEquals(listOf("mail:a", "mail:gone"), plan.withdraw)
    assertEquals(listOf(Posted("c", "mail:c")), plan.state.posted)
  }

  @Test
  fun `a tap stays on the server's site`() {
    val server = "https://ismou.example"
    assertEquals("https://ismou.example/x", NotificationLinks.safe("https://ismou.example/x", server))
    assertEquals("https://mail.ismou.example/1", NotificationLinks.safe("https://mail.ismou.example/1", server))
    for (other in listOf("https://evil.example", "http://ismou.example", "https://notismou.example",
      "https://a@ismou.example", "javascript:alert(1)")) {
      assertEquals(server, NotificationLinks.safe(other, server))
    }
    assertEquals(
      "https://192.168.1.4:8443/1",
      NotificationLinks.safe("https://192.168.1.4:8443/1", "https://192.168.1.4"),
    )
    assertEquals("https://192.168.1.4", NotificationLinks.safe("https://x.192.168.1.4", "https://192.168.1.4"))
  }

  @Test
  fun `an Artemis notification opens its conversation`() {
    assertEquals(
      "ismou-artemis:///?conversation=c1",
      NotificationLinks.inArtemis("https://ismou.example/?conversation=c1"),
    )
  }

  @Test
  fun `the core's answer and the kept state are read back`() {
    val notices =
      NotificationAnswer.parse(
        JSONObject(
          """{"notifications":[{"id":"a","app":{"id":"mail","name":"Mail"},"level":"normal","title":"T","body":"",
          "url":"https://ismou.example","tag":null,"createdAt":"2026-12-28T10:00:00.000Z","readAt":null}]}""",
        ),
      )
    assertEquals("mail:a", notices.single().key)
    assertEquals(false, notices.single().read)
    val shown = Shown(5, listOf(Posted("a", "mail:a")))
    assertEquals(shown, NotificationAnswer.decode(NotificationAnswer.encode(shown)))
  }
}
