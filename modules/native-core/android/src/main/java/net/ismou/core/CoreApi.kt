package net.ismou.core

import android.accounts.Account
import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import org.json.JSONObject
import java.util.concurrent.TimeUnit

/** The core answered with an error (`ApiErrorBody`'s message when it gave one). */
class CoreException(val status: Int, message: String) : Exception(message) {
  val isNotFound get() = status == 404

  /** The core or the provider refused this request itself: sending it again won't help. */
  val isRefusal get() = status in 400..499 && status != 401 && status != 408 && status != 429
}

/**
 * The core's entity API (`CORE_API_PATHS.entit…`), for the device account: what the Ismou apps
 * call from Android itself (sync adapters, the documents provider), the web clients' relay
 * aside. A token the core refuses is replaced once.
 */
class CoreApi(
  private val serverUrl: String,
  private val account: Account,
  private val tokens: AccountTokens,
  private val http: OkHttpClient = sharedClient,
) {
  companion object {
    /** One connection pool for the process. */
    val sharedClient: OkHttpClient by lazy {
      OkHttpClient.Builder()
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(60, TimeUnit.SECONDS)
        .writeTimeout(5, TimeUnit.MINUTES)
        .build()
    }

    private val JSON = "application/json".toMediaType()

    /** The API of the device's Ismou account, if one is signed in. */
    fun forDeviceAccount(context: Context, scope: TokenScope): CoreApi? {
      val account = IsmouAccounts.find(context) ?: return null
      return CoreApi(IsmouAccounts.serverOf(context, account), account, AccountTokens(context, scope))
    }
  }

  /** An address of the core's API: `segments` are encoded one by one. */
  fun url(vararg segments: String, query: Map<String, String?> = emptyMap()): HttpUrl {
    val builder = serverUrl.toHttpUrl().newBuilder().addPathSegment("api")
    for (segment in segments) builder.addPathSegment(segment)
    for ((name, value) in query) if (value != null) builder.addQueryParameter(name, value)
    return builder.build()
  }

  /** Sends a request with the account's token, once again with a fresh one if it was refused. */
  suspend fun execute(build: Request.Builder.() -> Unit): Response =
    withContext(Dispatchers.IO) {
      val token = tokens.accessToken(account)
      val first = http.newCall(request(token, build)).execute()
      if (first.code != 401) return@withContext first
      first.close()
      tokens.invalidate(token)
      http.newCall(request(tokens.accessToken(account), build)).execute()
    }

  private fun request(token: String, build: Request.Builder.() -> Unit) =
    Request.Builder().apply(build).header("Authorization", "Bearer $token").build()

  /** Sends a request and reads its JSON answer; an error answer throws `CoreException`. */
  suspend fun json(build: Request.Builder.() -> Unit): JSONObject? =
    execute(build).use { response ->
      val text = response.body?.string().orEmpty()
      if (!response.isSuccessful) throw errorOf(response.code, text)
      if (text.isBlank()) null else JSONObject(text)
    }

  /**
   * A public file of the core (a contact's photo) by its address: sent without the token, which
   * it needs none of, and refused beyond [maxBytes].
   */
  suspend fun download(address: String, maxBytes: Int): ByteArray =
    withContext(Dispatchers.IO) {
      val request = Request.Builder().url(address.toHttpUrl()).build()
      http.newCall(request).execute().use { response ->
        if (!response.isSuccessful) throw CoreException(response.code, "The file answered ${response.code}.")
        val body = response.body ?: throw CoreException(502, "The file came empty.")
        if (body.contentLength() > maxBytes) throw CoreException(413, "The file is larger than $maxBytes bytes.")
        val out = java.io.ByteArrayOutputStream()
        val chunk = ByteArray(8192)
        body.byteStream().use { input ->
          while (true) {
            val read = input.read(chunk)
            if (read < 0) break
            out.write(chunk, 0, read)
            if (out.size() > maxBytes) throw CoreException(413, "The file is larger than $maxBytes bytes.")
          }
        }
        out.toByteArray()
      }
    }

  fun errorOf(status: Int, body: String): CoreException {
    val message = runCatching { JSONObject(body).optString("message") }.getOrNull()
    return CoreException(status, message?.takeIf { it.isNotBlank() } ?: "The core answered $status.")
  }

  // Entities -------------------------------------------------------------------------------

  suspend fun list(type: String, params: Map<String, String?> = emptyMap()): EntityList =
    EntityList.parse(json { url(url("entities", type, query = params)) } ?: JSONObject())

  suspend fun read(ref: EntityRef, via: EntityPointer? = null): Entity =
    resultOf(json { url(entityUrl(ref, via)) })

  /** Creates an entity at a provider, in `parent` (`<ownerId>:<id>`) if any. */
  suspend fun create(
    type: String,
    providerId: String,
    body: RequestBody,
    parent: String? = null,
    via: EntityPointer? = null,
  ): Entity =
    resultOf(
      json {
        url(url("entities", type, providerId, query = mapOf("parent" to parent, "via" to via?.toString())))
        post(body)
      },
    )

  suspend fun create(
    type: String,
    providerId: String,
    data: JSONObject,
    parent: String? = null,
    via: EntityPointer? = null,
  ) = create(type, providerId, data.toString().toRequestBody(JSON), parent, via)

  /** Updates an entity; `parent` (an id, same owner) moves it. */
  suspend fun update(ref: EntityRef, data: JSONObject, via: EntityPointer? = null, parent: String? = null): Entity =
    resultOf(
      json {
        url(entityUrl(ref, via, mapOf("parent" to parent)))
        patch(data.toString().toRequestBody(JSON))
      },
    )

  suspend fun delete(ref: EntityRef, via: EntityPointer? = null) {
    json {
      url(entityUrl(ref, via))
      delete()
    }
  }

  /** One of the type's own operations (`content`, `delete-occurrence`…): its raw answer. */
  suspend fun operation(
    ref: EntityRef,
    operation: String,
    via: EntityPointer? = null,
    query: Map<String, String?> = emptyMap(),
    build: Request.Builder.() -> Unit = {},
  ): Response =
    execute {
      url(entityUrl(ref, via, query, "operations", operation))
      build()
    }

  fun entityUrl(
    ref: EntityRef,
    via: EntityPointer?,
    query: Map<String, String?> = emptyMap(),
    vararg more: String,
  ): HttpUrl =
    url(
      "entities",
      ref.type,
      ref.providerId,
      ref.ownerId,
      ref.id,
      *more,
      query = query + ("via" to via?.toString()),
    )

  private fun resultOf(json: JSONObject?): Entity {
    val body = json ?: throw CoreException(502, "The core answered nothing.")
    return Entity.parse(body.optJSONObject("entity") ?: body)
  }
}
