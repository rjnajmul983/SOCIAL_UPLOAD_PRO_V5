package com.socialupload.pro.v5

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.pm.ServiceInfo
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.work.*
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.util.concurrent.TimeUnit

class FacebookPostWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
    private val store = Store(context)

    private fun notification(id: String): ForegroundInfo {
        val manager = applicationContext.getSystemService(NotificationManager::class.java)
        manager.createNotificationChannel(NotificationChannel("fb-posts", "Facebook posts", NotificationManager.IMPORTANCE_LOW))
        val notification = NotificationCompat.Builder(applicationContext, "fb-posts")
            .setSmallIcon(android.R.drawable.stat_sys_upload)
            .setContentTitle("Social Upload Pro")
            .setContentText("Publishing Facebook Page content")
            .setOngoing(true)
            .addAction(android.R.drawable.ic_menu_close_clear_cancel, "Cancel", WorkManager.getInstance(applicationContext).createCancelPendingIntent(this.id))
            .build()
        return if (Build.VERSION.SDK_INT >= 29)
            ForegroundInfo(id.hashCode().and(Int.MAX_VALUE).coerceAtLeast(1), notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
        else ForegroundInfo(id.hashCode().and(Int.MAX_VALUE).coerceAtLeast(1), notification)
    }


    override suspend fun doWork(): Result = withContext(Dispatchers.IO) {
        val id = inputData.getString("job") ?: return@withContext Result.failure()
        val job = store.get(id) ?: return@withContext Result.failure()
        if (job.optString("state") == "Submitted") return@withContext Result.success()
        val imageFile = File(applicationContext.filesDir, "post-$id.img")
        try {
            setForeground(notification(id))
            store.update(id, "state" to "Preparing", "error" to "")
            if (store.id("FB") != job.getString("account")) throw NeedsAttention("Reconnect the original Facebook Page.")
            val token = store.token()
            val account = PublishApi.facebookAccount(token)
            if (account.id != job.getString("account")) throw NeedsAttention("Facebook Page mismatch. Reconnect the original Page.")
            val type = job.getString("postType")
            val scheduledAt = job.optLong("scheduleAt", 0L)
            val remoteId = when (type) {
                "TEXT" -> {
                    store.update(id, "state" to "Publishing", "stage" to "publishing")
                    FacebookPostApi.publishText(account.id, job.optString("text"), scheduledAt, token)
                }
                "PHOTO", "PHOTO_STORY" -> {
                    val uri = Uri.parse(job.getString("imageUri"))
                    val mime = job.optString("mime", "image/jpeg").takeIf { it.startsWith("image/") } ?: "image/jpeg"
                    if (!imageFile.exists()) {
                        val temp = File(imageFile.path + ".part")
                        applicationContext.contentResolver.openInputStream(uri)?.use { input -> temp.outputStream().use { input.copyTo(it) } }
                            ?: throw NeedsAttention("Cannot read selected image. Select it again.")
                        if (temp.length() <= 0L) throw NeedsAttention("Selected image is empty.")
                        if (!temp.renameTo(imageFile)) throw IOException("Cannot stage Facebook image.")
                    }
                    if (type == "PHOTO") {
                        store.update(id, "state" to "Publishing", "stage" to "publishing", "progress" to 25)
                        FacebookPostApi.publishPhoto(account.id, imageFile, mime, job.optString("text"), scheduledAt, token)
                    } else {
                        if (scheduledAt > 0L) throw NeedsAttention("Facebook Photo Stories publish immediately; native Story scheduling is not available in this API flow.")
                        store.update(id, "state" to "Publishing Story", "stage" to "storyPublishing", "progress" to 25)
                        FacebookPostApi.publishPhotoStory(account.id, imageFile, mime, token)
                    }
                }
                else -> throw NeedsAttention("Unsupported Facebook post type: $type")
            }
            store.update(id, "state" to "Submitted", "stage" to "submitted", "progress" to 100, "remoteId" to remoteId, "error" to "")
            imageFile.delete()
            Result.success()
        } catch (e: CancellationException) { throw e }
        catch (e: Exception) {
            val stage = store.get(id)?.optString("stage").orEmpty()
            val uncertain = stage in listOf("publishing", "storyPublishing")
            val transient = e is IOException || (e is ApiFailure && (e.code == 429 || e.code in 500..599))
            val retry = transient && !uncertain && runAttemptCount < 3
            val message = if (uncertain) "Facebook's response may be delayed. Check Page posts/Stories before retrying to avoid duplicates." else when (e) {
                is ApiFailure, is NeedsAttention -> e.message.orEmpty()
                is IOException -> "Network or storage error. Check connection and free space."
                else -> "Facebook publishing failed. Reconnect the Page if the token has expired."
            }
            store.update(id, "state" to if (retry) "Retry waiting" else "Needs attention", "error" to message)
            if (retry) Result.retry() else Result.failure()
        }
    }

    companion object {
        fun workName(id: String) = "facebook-post-$id"
        fun enqueue(context: Context, job: JSONObject, wifi: Boolean = false) {
            val id = job.getString("id")
            val request = OneTimeWorkRequestBuilder<FacebookPostWorker>()
                .setInputData(workDataOf("job" to id))
                .setConstraints(Constraints.Builder().setRequiredNetworkType(if (wifi) NetworkType.UNMETERED else NetworkType.CONNECTED).build())
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
                .build()
            WorkManager.getInstance(context).enqueueUniqueWork(workName(id), ExistingWorkPolicy.KEEP, request)
        }
    }
}
