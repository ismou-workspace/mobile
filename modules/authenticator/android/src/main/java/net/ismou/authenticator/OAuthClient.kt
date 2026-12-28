package net.ismou.authenticator

import android.net.Uri
import android.util.Base64
import net.ismou.core.CoreApi
import net.ismou.core.IsmouAccounts
import net.ismou.core.Permissions
import okhttp3.FormBody
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.IOException
import java.security.MessageDigest
import java.security.SecureRandom
import java.time.Instant

/** The core refused the grant: the refresh token is gone (revoked, expired, replayed). */
class InvalidGrantException(message: String) : Exception(message)

/** The core refused a token request otherwise (`error`, and its `error_description`). */
class OAuthException(val error: String, description: String) : Exception(description.ifEmpty { error })

/** Where the core's OAuth endpoints are, from its discovery document. */
data class OAuthEndpoints(
  val authorization: String,
  val pushedAuthorization: String,
  val token: String,
  val revocation: String?,
)

/** What the core gave for a code or a refresh token. */
data class TokenResponse(
  val accessToken: String,
  val expiresIn: Long,
  val refreshToken: String?,
  val idToken: String?,
)

/**
 * The account's session at an app: its token (`Authorization: Bearer`), its expiry (ms), and the
 * permissions the account allowed the app in it, when the app's server says so ([scope]: `null`
 * when it doesn't, which the core can't tell from none).
 */
data class AppSession(val token: String, val expiresAt: Long, val scope: List<String>?)

/** A sign-in started: what the browser opens, what checks its answer, and the scope it asked for. */
data class PendingSignIn(
  val server: String,
  val authorizationUrl: Uri,
  val state: String,
  val verifier: String,
  val scope: String,
)

/**
 * The OAuth client of the Ismou mobile apps, a public native client (RFC 8252): PKCE, pushed
 * authorization requests, no secret. Blocking calls: run them off the main thread.
 */
class OAuthClient(private val server: String) {
  private val http = CoreApi.sharedClient

  fun endpoints(): OAuthEndpoints {
    val json = get("${server.trimEnd('/')}/oidc/.well-known/openid-configuration")
    return OAuthEndpoints(
      authorization = json.getString("authorization_endpoint"),
      pushedAuthorization = json.getString("pushed_authorization_request_endpoint"),
      token = json.getString("token_endpoint"),
      revocation = json.optString("revocation_endpoint").ifEmpty { null },
    )
  }

  /**
   * Pushes the authorization request for [scope] and returns the address the browser opens.
   * `prompt=consent` because offline access is only granted on a consent screen. The core shows
   * the whole [scope], and only the permissions the account has not allowed yet as new. [device]
   * is what the core's list of devices calls this phone.
   */
  fun begin(redirectUri: String, scope: String = SIGN_IN_SCOPE, device: String): PendingSignIn {
    val endpoints = endpoints()
    val state = random(16)
    val verifier = random(48)
    val pushed =
      post(
        endpoints.pushedAuthorization,
        mapOf(
          "client_id" to IsmouAccounts.CLIENT_ID,
          "response_type" to "code",
          "redirect_uri" to redirectUri,
          "scope" to scope,
          "state" to state,
          "code_challenge" to challengeOf(verifier),
          "code_challenge_method" to "S256",
          "prompt" to "consent",
          "device" to device,
        ),
      )
    val url =
      Uri.parse(endpoints.authorization)
        .buildUpon()
        .appendQueryParameter("client_id", IsmouAccounts.CLIENT_ID)
        .appendQueryParameter("request_uri", pushed.getString("request_uri"))
        .build()
    return PendingSignIn(server, url, state, verifier, scope)
  }

  fun exchange(code: String, redirectUri: String, verifier: String): TokenResponse =
    tokens(
      mapOf(
        "grant_type" to "authorization_code",
        "client_id" to IsmouAccounts.CLIENT_ID,
        "code" to code,
        "redirect_uri" to redirectUri,
        "code_verifier" to verifier,
      ),
    )

  /** A new access token limited to [permissions]; the refresh token rotates. */
  fun refresh(refreshToken: String, permissions: List<String>): TokenResponse =
    tokens(
      mapOf(
        "grant_type" to "refresh_token",
        "client_id" to IsmouAccounts.CLIENT_ID,
        "refresh_token" to refreshToken,
        "scope" to permissions.joinToString(" "),
      ),
    )

  /**
   * A session code for the app [audience] (its id), exchanged for [accessToken], the core's token
   * of the account (RFC 8693, `NATIVE_SESSION`): used once, within a minute, to open a session at
   * the app ([openAppSession]).
   */
  fun sessionCode(accessToken: String, audience: String): String =
    tokens(
      mapOf(
        "grant_type" to TOKEN_EXCHANGE,
        "client_id" to IsmouAccounts.CLIENT_ID,
        "subject_token" to accessToken,
        "subject_token_type" to ACCESS_TOKEN_TYPE,
        "requested_token_type" to SESSION_CODE_TYPE,
        "audience" to audience,
      ),
    ).accessToken

  /**
   * Opens the account's session at the app at [appUrl] with a session code ([sessionCode]): the
   * app's server gets tokens of its own for the account from the core, and answers its session.
   */
  fun openAppSession(appUrl: String, code: String): AppSession {
    val body = JSONObject().put("code", code).toString().toRequestBody(JSON)
    val request = Request.Builder().url("${appUrl.trimEnd('/')}$NATIVE_SESSIONS_PATH").post(body).build()
    val session = call(request)
    // The permissions the core's redeem granted, when the app's server passes them on.
    val scope = if (session.has("scope")) Permissions.parse(session.optString("scope")) else null
    return AppSession(
      session.getString("token"),
      Instant.parse(session.getString("expiresAt")).toEpochMilli(),
      scope,
    )
  }

  /**
   * Where the app [appId] is, from the core's launcher (what the account can open), or `null`
   * when the core has no such app.
   */
  fun appUrl(accessToken: String, appId: String): String? {
    val request =
      Request.Builder()
        .url("${server.trimEnd('/')}/api/launcher")
        .header("Authorization", "Bearer $accessToken")
        .get()
        .build()
    val entries = call(request).getJSONArray("entries")
    for (index in 0 until entries.length()) {
      val entry = entries.getJSONObject(index)
      if (entry.optString("kind") == "app" && entry.optString("id") == appId) return entry.getString("url")
    }
    return null
  }

  /** Revokes the grant behind [refreshToken]; best effort, signing out goes on regardless. */
  fun revoke(refreshToken: String) {
    val endpoint = endpoints().revocation ?: return
    post(
      endpoint,
      mapOf(
        "client_id" to IsmouAccounts.CLIENT_ID,
        "token" to refreshToken,
        "token_type_hint" to "refresh_token",
      ),
    )
  }

  private fun tokens(form: Map<String, String>): TokenResponse {
    val json = post(endpoints().token, form)
    return TokenResponse(
      accessToken = json.getString("access_token"),
      expiresIn = json.optLong("expires_in", 300),
      refreshToken = json.optString("refresh_token").ifEmpty { null },
      idToken = json.optString("id_token").ifEmpty { null },
    )
  }

  private fun get(url: String): JSONObject = call(Request.Builder().url(url).get().build())

  private fun post(url: String, form: Map<String, String>): JSONObject {
    val body = FormBody.Builder().apply { form.forEach { (name, value) -> add(name, value) } }.build()
    return call(Request.Builder().url(url).post(body).build())
  }

  private fun call(request: Request): JSONObject =
    http.newCall(request).execute().use { response ->
      val text = response.body?.string().orEmpty()
      if (response.isSuccessful) return if (text.isBlank()) JSONObject() else JSONObject(text)
      val body = runCatching { JSONObject(text) }.getOrNull()
      val error = body?.optString("error").orEmpty()
      if (error == "invalid_grant") throw InvalidGrantException(text)
      if (error.isNotEmpty()) throw OAuthException(error, body?.optString("error_description").orEmpty())
      throw IOException("${request.url.encodedPath} answered ${response.code}: $text")
    }

  companion object {
    /** Token exchange (RFC 8693): a session code at an app for the core's token (`NATIVE_SESSION`). */
    private const val TOKEN_EXCHANGE = "urn:ietf:params:oauth:grant-type:token-exchange"
    private const val ACCESS_TOKEN_TYPE = "urn:ietf:params:oauth:token-type:access_token"
    private const val SESSION_CODE_TYPE = "urn:ismou:params:oauth:token-type:native-session-code"

    /** Where an app opens sessions of native clients (`APP_PROTOCOL_PATHS.nativeSessions`). */
    private const val NATIVE_SESSIONS_PATH = "/api/platform/native-sessions"

    private val JSON = "application/json".toMediaType()

    /**
     * The first sign-in's scope: a refresh token, and no permission. Each app's permissions come on
     * its first use, on the consent screen (`Tokens` in `IsmouAuthenticator.kt`), never at sign-in.
     */
    val SIGN_IN_SCOPE: String = Permissions.authorizationScope(emptyList(), emptyList())

    private val randomness = SecureRandom()

    private fun random(bytes: Int): String =
      ByteArray(bytes).also(randomness::nextBytes).let(::base64Url)

    private fun challengeOf(verifier: String): String =
      base64Url(MessageDigest.getInstance("SHA-256").digest(verifier.toByteArray(Charsets.US_ASCII)))

    private fun base64Url(bytes: ByteArray): String =
      Base64.encodeToString(bytes, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)

    /** The claims of an ID token. Not verified: it came straight from the core over TLS. */
    fun claimsOf(idToken: String): JSONObject {
      val payload = idToken.split('.').getOrNull(1) ?: return JSONObject()
      return JSONObject(String(Base64.decode(payload, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)))
    }
  }
}
