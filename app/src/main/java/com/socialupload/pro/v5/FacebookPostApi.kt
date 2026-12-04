package com.socialupload.pro.v5

import okhttp3.FormBody
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.asRequestBody
import org.json.JSONObject
import java.io.File
import java.util.concurrent.TimeUnit

/** Facebook Page feed, photo and photo-story publishing. Uses the existing encrypted Page token. */
object FacebookPostApi {
    private const val GRAPH = "https://graph.facebook.com/v27.0"
    private const val MAX_PHOTO_BYTES = 10L * 1024L * 1024L
    private val http = OkHttpClient.Builder()
        .connectTimeout(30, TimeUnit.SECONDS)
        .readTimeout(5, TimeUnit.MINUTES)
        .writeTimeout(5, TimeUnit.MINUTES)
        .retryOnConnectionFailure(false)
        .build()

    private fun checked(response: okhttp3.Response): JSONObject {
        val raw = response.body?.string().orEmpty()
        if (!response.isSuccessful) throw ApiFailure(response.code, "Facebook API HTTP ${response.code}. Check Page permissions and token.")
        return try { JSONObject(raw) } catch (_: Exception) { throw NeedsAttention("Facebook returned an unexpected response. Check the Page before retrying.") }
    }

    private fun postForm(path: String, body: FormBody): JSONObject {
        val request = Request.Builder().url("$GRAPH/$path").post(body).build()
        return http.newCall(request).execute().use(::checked)
    }

    private fun validatePhoto(file: File, mime: String) {
        if (!file.exists() || file.length() <= 0L) throw NeedsAttention("Selected photo is empty or unavailable.")
        if (file.length() > MAX_PHOTO_BYTES) throw NeedsAttention("Facebook Page photos and photo Stories must be 10 MB or smaller.")
        if (mime !in setOf("image/jpeg", "image/png", "image/gif", "image/bmp", "image/tiff"))
            throw NeedsAttention("Choose a JPEG, PNG, GIF, BMP or TIFF image for Facebook.")
    }

    private fun scheduledFields(builder: FormBody.Builder, publishAt: Long) {
        if (publishAt > 0L) {
            val error = PublishingSchedule.validationError(publishAt)
            if (error != null) throw NeedsAttention(error)
            builder.add("published", "false")
                .add("scheduled_publish_time", PublishingSchedule.unixSeconds(publishAt))
                .add("unpublished_content_type", "SCHEDULED")
        } else builder.add("published", "true")
    }

    fun publishText(pageId: String, message: String, publishAt: Long, token: String): String {
        if (message.isBlank()) throw NeedsAttention("Write some text before publishing the Facebook post.")
        val body = FormBody.Builder()
            .add("message", message.trim())
            .add("access_token", token)
        scheduledFields(body, publishAt)
        val result = postForm("$pageId/feed", body.build())
        return result.optString("id").takeIf { it.isNotBlank() }
            ?: throw NeedsAttention("Facebook did not return a post ID. Check the Page before retrying.")
    }

    fun publishPhoto(pageId: String, file: File, mime: String, caption: String, publishAt: Long, token: String): String {
        validatePhoto(file, mime)
        if (publishAt > 0L) {
            val error = PublishingSchedule.validationError(publishAt)
            if (error != null) throw NeedsAttention(error)
        }
        val body = MultipartBody.Builder().setType(MultipartBody.FORM)
            .addFormDataPart("caption", caption)
            .addFormDataPart("access_token", token)
            .addFormDataPart("published", if (publishAt > 0L) "false" else "true")
        if (publishAt > 0L) {
            body.addFormDataPart("scheduled_publish_time", PublishingSchedule.unixSeconds(publishAt))
                .addFormDataPart("unpublished_content_type", "SCHEDULED")
        }
        body.addFormDataPart("source", file.name, file.asRequestBody(mime.toMediaType()))
        val request = Request.Builder().url("$GRAPH/$pageId/photos").post(body.build()).build()
        val result = http.newCall(request).execute().use(::checked)
        return result.optString("post_id").ifBlank { result.optString("id") }
            .takeIf { it.isNotBlank() }
            ?: throw NeedsAttention("Facebook did not return a photo post ID. Check the Page before retrying.")
    }

    /** Photo Stories are published immediately; the Graph API story endpoint has no publish-time field. */
    fun publishPhotoStory(pageId: String, file: File, mime: String, token: String): String {
        validatePhoto(file, mime)
        val uploadBody = MultipartBody.Builder().setType(MultipartBody.FORM)
            .addFormDataPart("published", "false")
            .addFormDataPart("access_token", token)
            .addFormDataPart("source", file.name, file.asRequestBody(mime.toMediaType()))
            .build()
        val uploadRequest = Request.Builder().url("$GRAPH/$pageId/photos").post(uploadBody).build()
        val uploaded = http.newCall(uploadRequest).execute().use(::checked)
        val photoId = uploaded.optString("id").takeIf { it.isNotBlank() }
            ?: throw NeedsAttention("Facebook did not return a staged photo ID for the Story.")
        val storyBody = FormBody.Builder().add("photo_id", photoId).add("access_token", token).build()
        val story = postForm("$pageId/photo_stories", storyBody)
        return story.optString("post_id").takeIf { it.isNotBlank() }
            ?: throw NeedsAttention("Facebook did not confirm the Story post. Check the Page before retrying.")
    }
}
