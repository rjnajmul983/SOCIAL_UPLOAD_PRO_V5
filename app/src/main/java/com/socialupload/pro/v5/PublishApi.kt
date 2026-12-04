package com.socialupload.pro.v5

import android.content.Context
import com.google.android.gms.auth.api.identity.AuthorizationRequest
import com.google.android.gms.auth.api.identity.Identity
import com.google.android.gms.common.api.Scope
import com.google.android.gms.tasks.Tasks
import okhttp3.*
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.RequestBody.Companion.asRequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.MediaType.Companion.toMediaType
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.io.RandomAccessFile
import java.util.concurrent.TimeUnit

class ApiFailure(val code: Int, message: String) : Exception(message)
class NeedsAttention(message: String) : Exception(message)
data class Account(val id: String, val name: String)
object PublishApi {
    private val http = OkHttpClient.Builder().connectTimeout(30, TimeUnit.SECONDS).readTimeout(10, TimeUnit.MINUTES)
        .writeTimeout(10, TimeUnit.MINUTES).retryOnConnectionFailure(false).followRedirects(false).followSslRedirects(false).build()
    private val jsonType = "application/json; charset=utf-8".toMediaType()
    private val bytesType = "application/octet-stream".toMediaType()
    private const val GRAPH = "https://graph.facebook.com/v27.0"
    fun googleRequest() = AuthorizationRequest.builder().setRequestedScopes(listOf(
        Scope("https://www.googleapis.com/auth/youtube.upload"), Scope("https://www.googleapis.com/auth/youtube.readonly")
    )).build()
    fun googleToken(context: Context): String {
        val result = Tasks.await(Identity.getAuthorizationClient(context).authorize(googleRequest()), 45, TimeUnit.SECONDS)
        if (result.hasResolution()) throw NeedsAttention("Reconnect YouTube in the app, then retry.")
        return result.accessToken ?: throw NeedsAttention("YouTube authorization required.")
    }
    private fun req(url: String, token: String) = Request.Builder().url(url).header("Authorization", "Bearer $token")
    private fun checked(r: Response): JSONObject {
        val raw = r.body?.string().orEmpty()
        if (!r.isSuccessful) throw ApiFailure(r.code, "Platform API HTTP ${r.code}. Check permissions, account and quota.")
        return try { JSONObject(raw) } catch (_: Exception) { throw NeedsAttention("Unexpected API response. Check the platform before retrying.") }
    }
    private fun call(request: Request): JSONObject = http.newCall(request).execute().use { checked(it) }
    fun youtubeAccount(token: String): Account {
        val a = call(req("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", token).get().build()).getJSONArray("items")
        if (a.length() != 1) throw NeedsAttention("Select a Google identity with exactly one accessible channel.")
        val item = a.getJSONObject(0)
        return Account(item.getString("id"), item.getJSONObject("snippet").getString("title"))
    }
    fun facebookAccount(token: String): Account {
        val j = call(req("$GRAPH/me?fields=id,name", token).get().build())
        val id = j.getString("id")
        // Verify the token resolves to an object with the Page reels edge; personal tokens are not supported.
        call(req("$GRAPH/$id?fields=id,name,category", token).get().build()).let {
            if (!it.has("category")) throw NeedsAttention("A Facebook Page access token is required.")
        }
        return Account(id, j.getString("name"))
    }
    private fun trusted(url: String, host: String): String {
        val parsed = url.toHttpUrlOrNull() ?: throw NeedsAttention("Invalid upload endpoint.")
        if (!parsed.isHttps || parsed.host != host || parsed.port != 443) throw NeedsAttention("Unexpected upload endpoint.")
        return url
    }
    private fun offset(r: Response): Long {
        return try { UploadRanges.nextOffset(r.header("Range")) } catch (_: IllegalArgumentException) { throw NeedsAttention("Invalid server offset.") }
    }
    private fun ytResult(r: Response): String = checked(r).getString("id")
    fun youtube(file: File, j: JSONObject, store: Store, token: String, progress: (Int) -> Unit): String {
        val id = j.getString("id")
        var session = j.optString("session")
        val size = file.length()
        val mime = j.optString("mime", "video/mp4")
        var pos = 0L
        if (session.isBlank()) {
            val scheduledAt = j.optLong("scheduleAt", 0L)
            if (scheduledAt > 0L) PublishingSchedule.validationError(scheduledAt)?.let { throw NeedsAttention(it) }
            val privacy = if (scheduledAt > 0L) "private" else j.getString("privacy")
            val snippet = JSONObject().put("title", j.getString("title")).put("description", j.getString("description")).put("categoryId", "22")
            val status = JSONObject().put("privacyStatus", privacy).put("selfDeclaredMadeForKids", j.getBoolean("kids"))
            if (scheduledAt > 0L) status.put("publishAt", PublishingSchedule.youtubeIso(scheduledAt))
            val metadata = JSONObject().put("snippet", snippet).put("status", status)
            val request = req("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", token)
                .header("X-Upload-Content-Length", size.toString()).header("X-Upload-Content-Type", mime)
                .post(metadata.toString().toRequestBody(jsonType)).build()
            http.newCall(request).execute().use { r ->
                if (!r.isSuccessful) checked(r)
                session = trusted(r.header("Location") ?: throw NeedsAttention("No upload session returned."), "www.googleapis.com")
                store.update(id, "session" to session)
            }
        } else {
            trusted(session, "www.googleapis.com")
            val probe = req(session, token).header("Content-Range", "bytes */$size").put(ByteArray(0).toRequestBody(null)).build()
            http.newCall(probe).execute().use { r ->
                when { r.isSuccessful -> return ytResult(r); r.code == 308 -> pos = offset(r); r.code == 404 || r.code == 410 -> throw NeedsAttention("Upload session expired. Check YouTube Studio before creating a new job."); else -> checked(r) }
            }
        }
        RandomAccessFile(file, "r").use { src ->
            while (pos < size) {
                if (Thread.currentThread().isInterrupted) throw IOException("Interrupted")
                val n = UploadRanges.chunkLength(pos, size)
                val data = ByteArray(n); src.seek(pos); src.readFully(data)
                val request = req(session, token).header("Content-Range", "bytes $pos-${pos+n-1}/$size")
                    .put(data.toRequestBody(mime.toMediaType())).build()
                http.newCall(request).execute().use { r ->
                    when { r.isSuccessful -> { progress(100); return ytResult(r) }; r.code == 308 -> {
                        val next = offset(r); if (next <= pos || next > size) throw IOException("Upload stalled")
                        pos = next; progress((pos * 100 / size).toInt())
                    }; else -> checked(r) }
                }
            }
        }
        throw IOException("Final confirmation missing; retry will query the same session.")
    }
    private fun form(vararg pairs: Pair<String, String>) = FormBody.Builder().apply { pairs.forEach { add(it.first, it.second) } }.build()
    fun facebook(file: File, j: JSONObject, store: Store, token: String, progress: (Int) -> Unit): String {
        val id = j.getString("id")
        val edge = "$GRAPH/${j.getString("account")}/video_reels"
        var video = j.optString("remoteId")
        var stage = j.optString("stage")
        if (stage == "submitted" && video.isNotBlank()) return video
        if (stage == "uploading" || stage == "publishing") throw NeedsAttention("Previous Facebook request has uncertain outcome. Check the Page before creating another job.")
        if (video.isBlank()) {
            val start = call(req(edge, token).post(form("upload_phase" to "start")).build())
            video = start.getString("video_id")
            val url = trusted(start.getString("upload_url"), "rupload.facebook.com")
            store.update(id, "remoteId" to video, "session" to url, "stage" to "created")
        }
        if (stage != "uploaded") {
            val url = trusted(store.get(id)!!.getString("session"), "rupload.facebook.com")
            store.update(id, "stage" to "uploading")
            val request = Request.Builder().url(url).header("Authorization", "OAuth $token")
                .header("offset", "0").header("file_size", file.length().toString())
                .post(file.asRequestBody(bytesType)).build()
            val result = call(request)
            if (!result.optBoolean("success", false)) throw NeedsAttention("Facebook did not confirm the file upload.")
            store.update(id, "stage" to "uploaded"); progress(90)
        }
        store.update(id, "stage" to "publishing")
        val scheduledAt = j.optLong("scheduleAt", 0L)
        if (scheduledAt > 0L) PublishingSchedule.validationError(scheduledAt)?.let { throw NeedsAttention(it) }
        val finishForm = FormBody.Builder()
            .add("upload_phase", "finish")
            .add("video_id", video)
            .add("video_state", if (scheduledAt > 0L) "SCHEDULED" else "PUBLISHED")
            .add("title", j.getString("title"))
            .add("description", j.getString("description"))
        if (scheduledAt > 0L) finishForm.add("scheduled_publish_time", PublishingSchedule.unixSeconds(scheduledAt))
        val finish = call(req(edge, token).post(finishForm.build()).build())
        if (!finish.optBoolean("success", false)) throw NeedsAttention("Facebook did not confirm the publish request.")
        store.update(id, "stage" to "submitted"); progress(100)
        return video
    }
}
