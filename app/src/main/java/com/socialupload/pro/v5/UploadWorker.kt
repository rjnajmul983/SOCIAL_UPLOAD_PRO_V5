package com.socialupload.pro.v5

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.pm.ServiceInfo
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.work.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.coroutines.CancellationException
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.util.concurrent.TimeUnit

class UploadWorker(context: Context, params: WorkerParameters): CoroutineWorker(context, params) {
    private val store = Store(context)
    private fun notification(id: String): ForegroundInfo {
        val nm = applicationContext.getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel("uploads", "Video uploads", NotificationManager.IMPORTANCE_LOW))
        val n = NotificationCompat.Builder(applicationContext, "uploads").setSmallIcon(android.R.drawable.stat_sys_upload)
            .setContentTitle("Social Upload Pro").setContentText("Uploading selected video").setOngoing(true)
            .addAction(android.R.drawable.ic_menu_close_clear_cancel, "Cancel", WorkManager.getInstance(applicationContext).createCancelPendingIntent(this.id)).build()
        return if (Build.VERSION.SDK_INT >= 29) ForegroundInfo(id.hashCode().and(Int.MAX_VALUE).coerceAtLeast(1), n, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
        else ForegroundInfo(id.hashCode().and(Int.MAX_VALUE).coerceAtLeast(1), n)
    }
    override suspend fun doWork(): Result = withContext(Dispatchers.IO) {
        val id = inputData.getString("job") ?: return@withContext Result.failure()
        val j = store.get(id) ?: return@withContext Result.failure()
        if (j.optString("state") == "Submitted") return@withContext Result.success()
        val platform = j.getString("platform")
        val file = File(applicationContext.filesDir, "upload-$id.mp4")
        try {
            setForeground(notification(id)); store.update(id, "state" to "Preparing", "error" to "")
            if (store.id(platform) != j.getString("account")) throw NeedsAttention("Reconnect the original destination account.")
            val token = if (platform == "YT") PublishApi.googleToken(applicationContext) else store.token()
            val account = if (platform == "YT") PublishApi.youtubeAccount(token) else PublishApi.facebookAccount(token)
            if (account.id != j.getString("account")) throw NeedsAttention("Account mismatch. Select the original destination.")
            if (!file.exists()) {
                val tmp = File(file.path + ".part")
                applicationContext.contentResolver.openInputStream(Uri.parse(j.getString("uri")))?.use { input -> tmp.outputStream().use { input.copyTo(it) } }
                    ?: throw NeedsAttention("Cannot read selected video. Select it again.")
                if (tmp.length() == 0L) throw NeedsAttention("Video file is empty.")
                if (!tmp.renameTo(file)) throw IOException("Cannot stage video")
            }
            store.update(id, "state" to "Uploading")
            val progress: (Int) -> Unit = { p -> store.update(id, "progress" to p) }
            val remote = kotlinx.coroutines.runInterruptible { if (platform == "YT") PublishApi.youtube(file, j, store, token, progress) else PublishApi.facebook(file, j, store, token, progress) }
            store.update(id, "state" to "Submitted", "progress" to 100, "remoteId" to remote, "error" to "")
            file.delete(); Result.success()
        } catch (e: CancellationException) { throw e }
        catch (e: Exception) {
            val stage = store.get(id)?.optString("stage")
            val unsafeFb = platform == "FB" && (stage == "uploading" || stage == "publishing")
            val transient = e is IOException || (e is ApiFailure && (e.code == 429 || e.code in 500..599))
            val retry = transient && !unsafeFb && runAttemptCount < 4
            val message = if (unsafeFb) "Facebook outcome uncertain. Check the Page before creating a new job." else when(e) {
                is ApiFailure, is NeedsAttention -> e.message.orEmpty()
                is IOException -> "Network or storage error. Check connection and available space."
                else -> "Authorization or device error. Reconnect account and retry."
            }
            store.update(id, "state" to if (retry) "Retry waiting" else "Needs attention", "error" to message)
            if (retry) Result.retry() else Result.failure()
        }
    }
    companion object {
        fun enqueue(context: Context, job: JSONObject, delayMs: Long, wifi: Boolean) {
            val id = job.getString("id")
            val request = OneTimeWorkRequestBuilder<UploadWorker>().setInputData(workDataOf("job" to id))
                .setInitialDelay(delayMs.coerceAtLeast(0), TimeUnit.MILLISECONDS)
                .setConstraints(Constraints.Builder().setRequiredNetworkType(if (wifi) NetworkType.UNMETERED else NetworkType.CONNECTED).build())
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS).build()
            WorkManager.getInstance(context).enqueueUniqueWork("upload-$id", ExistingWorkPolicy.KEEP, request)
        }
    }
}
