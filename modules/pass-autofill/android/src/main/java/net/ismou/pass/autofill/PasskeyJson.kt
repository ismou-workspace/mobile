package net.ismou.pass.autofill

import net.ismou.pass.vault.passkey.CreatePasskeyRequest
import net.ismou.pass.vault.passkey.CreatedPasskey
import net.ismou.pass.vault.passkey.PasskeyAssertion
import org.json.JSONArray
import org.json.JSONObject
import java.net.URI

/**
 * The WebAuthn JSON of a passkey request and answer, as Credential Manager carries it (`requestJson`
 * in, the credential's JSON out). Parsing throws `IllegalArgumentException` (or a `JSONException`) on
 * a request that lacks what a passkey needs.
 */
object PasskeyJson {
  /** What a `get` request asks: the rpId it is for, and the challenge (base64url) to sign. */
  data class GetRequest(val rpId: String, val challenge: String)

  /** The rpId (the origin's host when the request leaves it out) and the challenge of a `get` request. */
  fun parseGet(requestJson: String, origin: String): GetRequest {
    val json = JSONObject(requestJson)
    val challenge = json.optString("challenge")
    require(challenge.isNotEmpty()) { "The request has no challenge." }
    return GetRequest(json.optString("rpId").ifEmpty { hostOf(origin) }, challenge)
  }

  /** The rpId a `get` request names, `null` when the request names none (or is not JSON). */
  fun rpIdOf(requestJson: String): String? =
    try {
      JSONObject(requestJson).optString("rpId").takeIf { it.isNotEmpty() }
    } catch (error: org.json.JSONException) {
      null
    }

  /** The `create` request, for [PassPasskeyAuthenticator.create]: the rp and user it names, from the page's [origin]. */
  fun parseCreate(requestJson: String, origin: String): CreatePasskeyRequest {
    val json = JSONObject(requestJson)
    val rp = json.getJSONObject("rp")
    val user = json.getJSONObject("user")
    return CreatePasskeyRequest(
      rpId = rp.optString("id").ifEmpty { hostOf(origin) },
      rpName = rp.optString("name"),
      origin = origin,
      challenge = json.getString("challenge"),
      userId = user.getString("id"),
      userName = user.optString("name"),
      userDisplayName = user.optString("displayName"),
    )
  }

  /** The `PublicKeyCredential` JSON of an assertion. */
  fun assertionJson(assertion: PasskeyAssertion): String {
    val response = JSONObject()
      .put("clientDataJSON", assertion.clientDataJson)
      .put("authenticatorData", assertion.authenticatorData)
      .put("signature", assertion.signature)
      .put("userHandle", assertion.userHandle)
    return JSONObject()
      .put("id", assertion.credentialId)
      .put("rawId", assertion.credentialId)
      .put("type", "public-key")
      .put("authenticatorAttachment", "platform")
      .put("response", response)
      .put("clientExtensionResults", JSONObject())
      .toString()
  }

  /** The `PublicKeyCredential` JSON of a creation (the attestation, the public key, ES256). */
  fun creationJson(created: CreatedPasskey): String {
    val response = JSONObject()
      .put("clientDataJSON", created.clientDataJson)
      .put("attestationObject", created.attestationObject)
      .put("authenticatorData", created.authenticatorData)
      .put("publicKey", created.publicKey)
      .put("publicKeyAlgorithm", -7)
      .put("transports", JSONArray(listOf("internal")))
    return JSONObject()
      .put("id", created.credentialId)
      .put("rawId", created.credentialId)
      .put("type", "public-key")
      .put("authenticatorAttachment", "platform")
      .put("response", response)
      .put("clientExtensionResults", JSONObject())
      .toString()
  }

  private fun hostOf(origin: String): String =
    URI(origin).host ?: throw IllegalArgumentException("The origin has no host.")
}
