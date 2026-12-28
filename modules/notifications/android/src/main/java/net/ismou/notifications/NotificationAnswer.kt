package net.ismou.notifications

import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant

/** The core's answer, and what is kept of the looks, as JSON. */
object NotificationAnswer {
  fun parse(answer: JSONObject): List<Notice> {
    val list = answer.getJSONArray("notifications")
    return List(list.length()) { index ->
      val entry = list.getJSONObject(index)
      val app = entry.getJSONObject("app")
      Notice(
        id = entry.getString("id"),
        appId = app.getString("id"),
        appName = app.getString("name"),
        title = entry.getString("title"),
        body = entry.optString("body"),
        url = entry.getString("url"),
        tag = if (entry.isNull("tag")) null else entry.optString("tag").ifEmpty { null },
        createdAt = Instant.parse(entry.getString("createdAt")).toEpochMilli(),
        read = !entry.isNull("readAt"),
      )
    }
  }

  fun encode(shown: Shown): String =
    JSONObject()
      .put("newest", shown.newest ?: JSONObject.NULL)
      .put("posted", JSONArray(shown.posted.map { JSONObject().put("id", it.id).put("key", it.key) }))
      .toString()

  fun decode(text: String?): Shown {
    if (text == null) return Shown(null, emptyList())
    val json = JSONObject(text)
    val posted = json.getJSONArray("posted")
    return Shown(
      newest = if (json.isNull("newest")) null else json.getLong("newest"),
      posted =
        List(posted.length()) { index ->
          val entry = posted.getJSONObject(index)
          Posted(entry.getString("id"), entry.getString("key"))
        },
    )
  }
}
