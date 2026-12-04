package com.socialupload.pro.v5

import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.util.concurrent.TimeUnit

/** Authenticated client for the Cloudflare Puzzle Automation Worker. */
object PuzzleAutomationApi {
    private val http = OkHttpClient.Builder()
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(45, TimeUnit.SECONDS)
        .writeTimeout(30, TimeUnit.SECONDS)
        .retryOnConnectionFailure(true)
        .build()
    private val jsonType = "application/json; charset=utf-8".toMediaType()

    private fun normalizedBase(baseUrl: String): String {
        val parsed = baseUrl.trim().trimEnd('/').toHttpUrlOrNull()
            ?: throw IOException("Enter a valid Cloudflare Worker URL.")
        if (!parsed.isHttps || parsed.host.isBlank() || parsed.query != null || parsed.encodedPath != "/") {
            throw IOException("The Worker URL must be an HTTPS base URL without a path or query.")
        }
        return parsed.toString().trimEnd('/')
    }

    private fun call(
        baseUrl: String,
        path: String,
        token: String? = null,
        method: String = "GET",
        body: JSONObject? = null
    ): String {
        val url = normalizedBase(baseUrl) + path
        val builder = Request.Builder().url(url).header("Accept", "application/json")
        if (!token.isNullOrBlank()) builder.header("Authorization", "Bearer $token")
        when (method) {
            "POST" -> builder.post((body ?: JSONObject()).toString().toRequestBody(jsonType))
            "GET" -> builder.get()
            else -> throw IOException("Unsupported request method.")
        }
        http.newCall(builder.build()).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            if (!response.isSuccessful) {
                val reason = runCatching { JSONObject(raw).optString("error") }.getOrNull().orEmpty()
                throw IOException(when (response.code) {
                    401 -> "Cloud authentication failed. Pair this device again."
                    403 -> if (reason.isNotBlank()) reason else "This action is not permitted."
                    409 -> if (reason.isNotBlank()) reason else "The automation state does not allow this action."
                    503 -> if (reason.isNotBlank()) reason else "Cloud automation is not configured yet."
                    else -> "Cloud API error (${response.code})${if (reason.isBlank()) "." else ": $reason"}"
                })
            }
            if (raw.isBlank()) return "{}"
            return raw
        }
    }

    fun pair(baseUrl: String, code: String, deviceName: String): JSONObject {
        val raw = call(
            baseUrl = baseUrl,
            path = "/v1/auth/pair",
            method = "POST",
            body = JSONObject().put("code", code.trim()).put("deviceName", deviceName.take(80))
        )
        return JSONObject(raw)
    }

    fun revoke(baseUrl: String, token: String) {
        call(baseUrl, "/v1/auth/revoke", token, "POST", JSONObject())
    }

    fun summary(baseUrl: String, token: String, date: String): JSONObject =
        JSONObject(call(baseUrl, "/v1/summary?date=$date", token))

    fun episodes(baseUrl: String, token: String, date: String): JSONArray =
        JSONArray(call(baseUrl, "/v1/episodes?date=$date", token))

    fun settings(baseUrl: String, token: String): JSONObject =
        JSONObject(call(baseUrl, "/v1/control/settings", token))

    fun updateSettings(baseUrl: String, token: String, paused: Boolean, publishEnabled: Boolean): JSONObject =
        JSONObject(call(
            baseUrl, "/v1/control/settings", token, "POST",
            JSONObject().put("paused", paused).put("publishEnabled", publishEnabled)
        ))

    fun run(baseUrl: String, token: String, date: String, dryRun: Boolean, publishRequested: Boolean): JSONObject =
        JSONObject(call(
            baseUrl, "/v1/control/run", token, "POST",
            JSONObject().put("runDate", date).put("dryRun", dryRun).put("publishRequested", publishRequested)
        ))

    fun workflowStatus(baseUrl: String, token: String): JSONObject =
        JSONObject(call(baseUrl, "/v1/control/status", token))
}
