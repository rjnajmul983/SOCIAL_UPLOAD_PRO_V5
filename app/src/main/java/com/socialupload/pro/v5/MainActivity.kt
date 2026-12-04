package com.socialupload.pro.v5

import android.Manifest
import android.app.DatePickerDialog
import android.app.TimePickerDialog
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.result.IntentSenderRequest
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.work.WorkManager
import androidx.work.WorkInfo
import com.google.android.gms.auth.api.identity.Identity
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.util.UUID
import java.util.Calendar
import java.util.Date
import java.text.SimpleDateFormat
import java.util.Locale

class MainActivity : ComponentActivity() {
    private val store by lazy { Store(this) }
    private val wm by lazy { WorkManager.getInstance(this) }
    private val metadataPrefs by lazy { getSharedPreferences("content_engine_v5", MODE_PRIVATE) }

    private fun chooseDateTime(initialMillis: Long, onSelected: (Long) -> Unit) {
        val base = Calendar.getInstance().apply { timeInMillis = initialMillis.coerceAtLeast(System.currentTimeMillis()) }
        DatePickerDialog(this, { _, year, month, day ->
            TimePickerDialog(this, { _, hour, minute ->
                val selected = Calendar.getInstance().apply {
                    set(Calendar.YEAR, year); set(Calendar.MONTH, month); set(Calendar.DAY_OF_MONTH, day)
                    set(Calendar.HOUR_OF_DAY, hour); set(Calendar.MINUTE, minute); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
                }.timeInMillis
                onSelected(selected)
            }, base.get(Calendar.HOUR_OF_DAY), base.get(Calendar.MINUTE), false).show()
        }, base.get(Calendar.YEAR), base.get(Calendar.MONTH), base.get(Calendar.DAY_OF_MONTH)).apply {
            datePicker.minDate = System.currentTimeMillis()
        }.show()
    }

    private fun dateTimeLabel(millis: Long): String = SimpleDateFormat("EEE, dd MMM yyyy • hh:mm a", Locale.getDefault()).format(Date(millis))
    private fun workName(job: JSONObject): String = if (job.optString("platform") == "FB_POST") FacebookPostWorker.workName(job.getString("id")) else "upload-${job.getString("id")}"
    private fun usedTitles(): MutableSet<String> {
        val saved = metadataPrefs.getStringSet("used_titles", emptySet()).orEmpty()
        return (saved + store.all().map { ContentEngine.normalize(it.optString("title")) }).toMutableSet()
    }
    private fun rememberQueuedTitle(title: String) {
        val saved = metadataPrefs.getStringSet("used_titles", emptySet()).orEmpty().toMutableSet()
        saved.add(ContentEngine.normalize(title))
        metadataPrefs.edit().putStringSet("used_titles", saved).apply()
    }
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED)
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
        setContent { MaterialTheme(colorScheme = lightColorScheme(primary = Color(0xFF2449AF), surface = Color(0xFFF6F8FC))) { Screen() } }
    }
    @Composable private fun Screen() {
        val scope = rememberCoroutineScope()
        var ytName by remember { mutableStateOf(store.name("YT")) }
        var fbName by remember { mutableStateOf(store.name("FB")) }
        var fbToken by remember { mutableStateOf("") }
        var selected by remember { mutableStateOf<List<Uri>>(emptyList()) }
        var title by remember { mutableStateOf("") }
        var description by remember { mutableStateOf("") }
        var fbDescription by remember { mutableStateOf("") }
        var privacy by remember { mutableStateOf("private") }
        var kids by remember { mutableStateOf<Boolean?>(null) }
        var yt by remember { mutableStateOf(true) }
        var fb by remember { mutableStateOf(true) }
        var wifi by remember { mutableStateOf(false) }
        var minutes by remember { mutableStateOf("0") }
        var nativeSchedule by remember { mutableStateOf(false) }
        var nativeScheduleAt by remember { mutableStateOf(System.currentTimeMillis() + 60L * 60L * 1000L) }
        var fbPostType by remember { mutableStateOf("TEXT") }
        var fbPostText by remember { mutableStateOf("") }
        var fbPostImage by remember { mutableStateOf<Uri?>(null) }
        var fbPostSchedule by remember { mutableStateOf(false) }
        var fbPostScheduleAt by remember { mutableStateOf(System.currentTimeMillis() + 60L * 60L * 1000L) }
        var fbPostConfirm by remember { mutableStateOf(false) }
        var fbPostQueueing by remember { mutableStateOf(false) }
        var auto by remember { mutableStateOf(metadataPrefs.getBoolean("auto", true)) }
        var profile by remember { mutableStateOf(metadataPrefs.getInt("profile", 0).coerceIn(0, ContentEngine.profiles.lastIndex)) }
        var event by remember { mutableStateOf(metadataPrefs.getString("event", "General").orEmpty().takeIf { it in ContentEngine.profiles[profile].events } ?: "General") }
        var brand by remember { mutableStateOf(metadataPrefs.getString("brand", ytName).orEmpty()) }
        var drafts by remember { mutableStateOf<List<Metadata>>(emptyList()) }
        var draftIndex by remember { mutableStateOf(0) }
        var message by remember { mutableStateOf("") }
        var queueing by remember { mutableStateOf(false) }
        fun saveGeneratorSettings() {
            metadataPrefs.edit().putBoolean("auto", auto).putInt("profile", profile).putString("event", event).putString("brand", brand).apply()
        }
        fun generate(uris: List<Uri>, rotate: Boolean = false) {
            if (uris.isEmpty()) { drafts = emptyList(); draftIndex = 0; return }
            try {
                val used = usedTitles()
                if (rotate) used.addAll(drafts.map { ContentEngine.normalize(it.title) })
                drafts = uris.map { ContentEngine.generate(profile, event, brand, used) }
                draftIndex = draftIndex.coerceIn(0, drafts.lastIndex)
                message = "Generated ${drafts.size} unique titles and platform captions. Review before posting."
            } catch (e: Exception) { drafts = emptyList(); draftIndex = 0; message = e.message ?: "Generation failed. Try another event." }
        }
        fun updateDraft(transform: (Metadata) -> Metadata) {
            if (draftIndex in drafts.indices) drafts = drafts.toMutableList().apply { this[draftIndex] = transform(this[draftIndex]) }
        }
        var busy by remember { mutableStateOf(false) }
        var confirm by remember { mutableStateOf(false) }
        var jobs by remember { mutableStateOf<List<JSONObject>>(emptyList()) }
        var states by remember { mutableStateOf<Map<String, WorkInfo.State>>(emptyMap()) }
        fun connectYoutube(token: String?) {
            if (token.isNullOrBlank()) { message = "Authorization returned no token."; return }
            scope.launch {
                busy = true
                try {
                    val a = withContext(Dispatchers.IO) { PublishApi.youtubeAccount(token).also { store.connect("YT", it.id, it.name, "") } }
                    ytName = a.name; message = "YouTube connected: ${a.name}"
                } catch (_: Exception) { message = "YouTube connection failed. Check Cloud API, OAuth SHA-1 and channel." }
                finally { busy = false }
            }
        }
        val googleLauncher = rememberLauncherForActivityResult(ActivityResultContracts.StartIntentSenderForResult()) { result ->
            if (result.resultCode == RESULT_OK) {
                try { connectYoutube(Identity.getAuthorizationClient(this@MainActivity).getAuthorizationResultFromIntent(result.data).accessToken) }
                catch (_: Exception) { message = "Google authorization cancelled or failed." }
            } else message = "Google authorization cancelled."
        }
        val picker = rememberLauncherForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris ->
            selected = uris.filter { uri ->
                runCatching { contentResolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION) }.isSuccess
            }.distinct()
            draftIndex = 0
            if (auto) generate(selected) else { drafts = emptyList(); message = "${selected.size} video(s) selected." }
        }
        val imagePicker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
            if (uri != null) {
                runCatching { contentResolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION) }
                fbPostImage = uri
            }
        }
        LaunchedEffect(Unit) {
            while (true) {
                val snapshot = withContext(Dispatchers.IO) {
                    val list = store.all()
                    val s = list.associate { j ->
                        val id = j.getString("id")
                        val info = runCatching { wm.getWorkInfosForUniqueWork(workName(j)).get().let { list -> list.firstOrNull { !it.state.isFinished } ?: list.lastOrNull() } }.getOrNull()
                        id to (info?.state ?: WorkInfo.State.FAILED)
                    }
                    list to s
                }
                jobs = snapshot.first; states = snapshot.second; delay(1400)
            }
        }
        Scaffold { padding ->
            LazyColumn(Modifier.fillMaxSize().padding(padding).padding(horizontal = 18.dp), verticalArrangement = Arrangement.spacedBy(12.dp), contentPadding = PaddingValues(vertical = 18.dp)) {
                item {
                    Text("SOCIAL UPLOAD PRO", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
                    Text("Creator studio • v5.0 Fresh Start + Native Publishing", color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                item { PuzzleAutomationPanel() }
                item {
                    ElevatedCard(Modifier.fillMaxWidth()) { Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("01  Connect accounts", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                        Text(if (ytName.isBlank()) "YouTube: not connected" else "YouTube: $ytName")
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(enabled = !busy, onClick = {
                                Identity.getAuthorizationClient(this@MainActivity).authorize(PublishApi.googleRequest())
                                    .addOnSuccessListener { r -> if (r.hasResolution()) {
                                        r.pendingIntent?.let { googleLauncher.launch(IntentSenderRequest.Builder(it.intentSender).build()) }
                                    } else connectYoutube(r.accessToken) }
                                    .addOnFailureListener { message = "Google authorization failed. Check OAuth setup." }
                            }) { Text("Connect YouTube") }
                            if (ytName.isNotBlank()) TextButton(onClick = { store.disconnect("YT"); ytName = "" }) { Text("Remove") }
                        }
                        HorizontalDivider()
                        Text(if (fbName.isBlank()) "Facebook Page: not connected" else "Facebook: $fbName")
                        Text("Use a Facebook Page access token from Meta. Never enter your Facebook password here.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        OutlinedTextField(fbToken, { fbToken = it }, label = { Text("Page access token") }, singleLine = true,
                            modifier = Modifier.fillMaxWidth(), visualTransformation = PasswordVisualTransformation())
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(enabled = fbToken.isNotBlank() && !busy, onClick = {
                                val token = fbToken.trim(); scope.launch {
                                    busy = true
                                    try {
                                        val a = withContext(Dispatchers.IO) { PublishApi.facebookAccount(token).also { store.connect("FB", it.id, it.name, token) } }
                                        fbName = a.name; fbToken = ""; message = "Page connected: ${a.name}"
                                    } catch (_: Exception) { message = "Page token invalid or missing permissions." }
                                    finally { busy = false }
                                }
                            }) { Text("Connect Page") }
                            if (fbName.isNotBlank()) TextButton(onClick = { store.disconnect("FB"); fbName = "" }) { Text("Remove") }
                        }
                    } }
                }
                item {
                    ElevatedCard(Modifier.fillMaxWidth()) { Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("02  Create upload", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                        OutlinedButton(enabled = !queueing, onClick = { picker.launch(arrayOf("video/*")) }, modifier = Modifier.fillMaxWidth()) { Text("Select videos (${selected.size})") }
                        HorizontalDivider()
                        Text("Smart Content Engine", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                        Text("Offline templates • No AI API or subscription")
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Switch(checked = auto, onCheckedChange = { auto = it; saveGeneratorSettings(); if (it) generate(selected) else drafts = emptyList() })
                            Spacer(Modifier.width(8.dp)); Text("Auto-generate for each video")
                        }
                        if (auto) {
                            Text("Content category", fontWeight = FontWeight.Medium)
                            ContentEngine.profiles.forEachIndexed { index, p ->
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    RadioButton(selected = profile == index, onClick = { profile = index; event = "General"; saveGeneratorSettings(); generate(selected) }); Text(p.label)
                                }
                            }
                            Text("Event type (choose only if present in every selected video)")
                            var eventMenu by remember { mutableStateOf(false) }
                            Box {
                                OutlinedButton(onClick = { eventMenu = true }) { Text(event + " ▾") }
                                DropdownMenu(expanded = eventMenu, onDismissRequest = { eventMenu = false }) {
                                    ContentEngine.profiles[profile].events.forEach { e ->
                                        DropdownMenuItem(text = { Text(e) }, onClick = { event = e; eventMenu = false; saveGeneratorSettings(); generate(selected) })
                                    }
                                }
                            }
                            OutlinedTextField(brand, { brand = it.take(80); saveGeneratorSettings() }, label = { Text("Channel branding (optional)") }, modifier = Modifier.fillMaxWidth(), singleLine = true)
                            OutlinedButton(enabled = selected.isNotEmpty(), onClick = { generate(selected, true) }, modifier = Modifier.fillMaxWidth()) { Text("Generate / Regenerate all") }
                            Text("Changing branding applies on regeneration. General mode does not assume a specific jump or crash.", style = MaterialTheme.typography.bodySmall)
                            if (draftIndex in drafts.indices) {
                                val draft = drafts[draftIndex]
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                                    TextButton(enabled = draftIndex > 0, onClick = { draftIndex-- }) { Text("Previous") }
                                    Text("Video ${draftIndex + 1}/${drafts.size}")
                                    TextButton(enabled = draftIndex < drafts.lastIndex, onClick = { draftIndex++ }) { Text("Next") }
                                }
                                Text(selected.getOrNull(draftIndex)?.lastPathSegment.orEmpty(), style = MaterialTheme.typography.bodySmall, maxLines = 2)
                                OutlinedTextField(draft.title, { value -> updateDraft { it.copy(title = value.take(100)) } }, label = { Text("YouTube title (${draft.title.length}/100)") }, modifier = Modifier.fillMaxWidth())
                                OutlinedTextField(draft.description, { value -> updateDraft { it.copy(description = value.take(5000)) } }, label = { Text("YouTube description / hashtags") }, modifier = Modifier.fillMaxWidth(), minLines = 3)
                                OutlinedTextField(draft.facebook, { value -> updateDraft { it.copy(facebook = value.take(5000)) } }, label = { Text("Facebook caption / hashtags") }, modifier = Modifier.fillMaxWidth(), minLines = 3)
                            }
                        } else {
                            OutlinedTextField(title, { title = it.take(100) }, label = { Text("Title (blank = filename)") }, modifier = Modifier.fillMaxWidth())
                            OutlinedTextField(description, { description = it.take(5000) }, label = { Text("Description / hashtags") }, modifier = Modifier.fillMaxWidth(), minLines = 2)
                            OutlinedTextField(fbDescription, { fbDescription = it.take(5000) }, label = { Text("Facebook caption override (optional)") }, modifier = Modifier.fillMaxWidth())
                        }
                        HorizontalDivider()
                        Row(verticalAlignment = Alignment.CenterVertically) { Checkbox(yt, { yt = it }); Text("YouTube • Shorts / video") }
                        Row(verticalAlignment = Alignment.CenterVertically) { Checkbox(fb, { fb = it }); Text("Facebook • Page Reel") }
                        if (yt) {
                            Text("YouTube visibility")
                            if (nativeSchedule) Text("Private until scheduled publish time (required by YouTube)", style = MaterialTheme.typography.bodySmall)
                            else Row { listOf("private", "unlisted", "public").forEach { v -> Row(verticalAlignment = Alignment.CenterVertically) { RadioButton(privacy == v, { privacy = v }); Text(v) } } }
                            Text("Made for kids? (Required)")
                            Row(verticalAlignment = Alignment.CenterVertically) { RadioButton(kids == true, { kids = true }); Text("Yes"); RadioButton(kids == false, { kids = false }); Text("No") }
                        }
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Checkbox(nativeSchedule, { nativeSchedule = it; if (it) minutes = "0" })
                            Text("Schedule natively on YouTube / Facebook")
                        }
                        if (nativeSchedule) {
                            OutlinedButton(onClick = { chooseDateTime(nativeScheduleAt) { nativeScheduleAt = it } }, modifier = Modifier.fillMaxWidth()) {
                                Text("Publish at: ${dateTimeLabel(nativeScheduleAt)}")
                            }
                            PublishingSchedule.validationError(nativeScheduleAt)?.let { Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall) }
                            if (yt) Text("YouTube keeps the video Private until the scheduled publish time.", style = MaterialTheme.typography.bodySmall)
                            if (fb) Text("Facebook Reel will be sent with native SCHEDULED status.", style = MaterialTheme.typography.bodySmall)
                            Text("Upload starts now. For large videos, choose a publish time at least 30 minutes ahead; keep the network available until the platform accepts the schedule.", style = MaterialTheme.typography.bodySmall)
                        } else {
                            OutlinedTextField(minutes, { minutes = it.filter(Char::isDigit).take(6) }, label = { Text("Local upload delay (minutes; 0 = now)") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), modifier = Modifier.fillMaxWidth())
                        }
                        Row(verticalAlignment = Alignment.CenterVertically) { Checkbox(wifi, { wifi = it }); Text("Unmetered network only") }
                        Button(modifier = Modifier.fillMaxWidth(), enabled = !queueing && selected.isNotEmpty() && (!auto || (drafts.size == selected.size && drafts.all { it.title.isNotBlank() } && drafts.map { ContentEngine.normalize(it.title) }.distinct().size == drafts.size)) && (yt || fb) && (!yt || (ytName.isNotBlank() && kids != null)) && (!fb || fbName.isNotBlank()) && (if (nativeSchedule) PublishingSchedule.validationError(nativeScheduleAt) == null else minutes.toLongOrNull() != null), onClick = { confirm = true }) { Text(if (nativeSchedule) "Review & schedule on platforms" else "Review & queue uploads") }
                    } }
                }
                item {
                    ElevatedCard(Modifier.fillMaxWidth()) { Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("03  Facebook Post Studio", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                        Text(if (fbName.isBlank()) "Connect a Facebook Page above to publish." else "Publishing to: $fbName", style = MaterialTheme.typography.bodySmall)
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            RadioButton(fbPostType == "TEXT", { fbPostType = "TEXT" }); Text("Text")
                            Spacer(Modifier.width(8.dp)); RadioButton(fbPostType == "PHOTO", { fbPostType = "PHOTO" }); Text("Photo")
                            Spacer(Modifier.width(8.dp)); RadioButton(fbPostType == "PHOTO_STORY", { fbPostType = "PHOTO_STORY"; fbPostSchedule = false }); Text("Photo Story")
                        }
                        if (fbPostType != "PHOTO_STORY") {
                            OutlinedTextField(fbPostText, { fbPostText = it.take(5000) }, label = { Text(if (fbPostType == "TEXT") "Facebook post text" else "Photo caption (optional)") }, modifier = Modifier.fillMaxWidth(), minLines = 3)
                        } else {
                            Text("Photo Story publishes immediately. Story text overlays and native API scheduling are not available in this composer.", style = MaterialTheme.typography.bodySmall)
                        }
                        if (fbPostType != "TEXT") {
                            OutlinedButton(onClick = { imagePicker.launch(arrayOf("image/*")) }, modifier = Modifier.fillMaxWidth()) {
                                Text(if (fbPostImage == null) "Select photo" else "Change selected photo")
                            }
                            fbPostImage?.let { uri -> Text(uri.lastPathSegment ?: "Photo selected", style = MaterialTheme.typography.bodySmall) }
                            Text("Facebook Page photo limit: 10 MB. JPEG, PNG, GIF, BMP or TIFF.", style = MaterialTheme.typography.bodySmall)
                        }
                        if (fbPostType != "PHOTO_STORY") {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Checkbox(fbPostSchedule, { fbPostSchedule = it })
                                Text("Schedule natively on Facebook")
                            }
                            if (fbPostSchedule) {
                                OutlinedButton(onClick = { chooseDateTime(fbPostScheduleAt) { fbPostScheduleAt = it } }, modifier = Modifier.fillMaxWidth()) {
                                    Text("Publish at: ${dateTimeLabel(fbPostScheduleAt)}")
                                }
                                PublishingSchedule.validationError(fbPostScheduleAt)?.let { Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall) }
                                Text("Facebook stores this in its own scheduled posts. The phone does not need to stay on after Meta accepts it.", style = MaterialTheme.typography.bodySmall)
                            }
                        }
                        val postReady = fbName.isNotBlank() && (if (fbPostType == "TEXT") fbPostText.isNotBlank() else fbPostImage != null) &&
                            (fbPostType == "PHOTO_STORY" || !fbPostSchedule || PublishingSchedule.validationError(fbPostScheduleAt) == null)
                        Button(enabled = postReady && !fbPostQueueing, onClick = { fbPostConfirm = true }, modifier = Modifier.fillMaxWidth()) {
                            Text(if (fbPostSchedule && fbPostType != "PHOTO_STORY") "Review & schedule Facebook post" else "Review & publish Facebook post")
                        }
                    } }
                }
                if (message.isNotBlank()) item { Text(message, color = MaterialTheme.colorScheme.primary) }
                item { Text("04  Queue & history", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold); if (jobs.isEmpty()) Text("No upload jobs yet.") }
                items(jobs, key = { it.getString("id") }) { j ->
                    val id = j.getString("id"); val state = states[id]; val active = state == WorkInfo.State.RUNNING || state == WorkInfo.State.ENQUEUED || state == WorkInfo.State.BLOCKED
                    val isFacebook = j.optString("platform") in listOf("FB", "FB_POST")
                    val unsafe = j.optString("stage") in listOf("uploading", "publishing", "storyPublishing", "submitted") && isFacebook
                    val platformLabel = if (j.optString("platform") == "FB_POST") "Facebook • ${j.optString("postType").replace('_', ' ')}" else "${j.getString("platform")} • ${j.optString("accountName")}"
                    ElevatedCard(Modifier.fillMaxWidth()) { Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(j.optString("title").ifBlank { j.optString("text").take(120).ifBlank { j.optString("postType", "Facebook post") } }, fontWeight = FontWeight.Bold)
                        Text("$platformLabel • ${if (state == WorkInfo.State.CANCELLED) "Cancelled" else j.optString("state")}")
                        if (j.optLong("scheduleAt") > 0L) Text("Platform scheduled for ${dateTimeLabel(j.optLong("scheduleAt"))}", style = MaterialTheme.typography.bodySmall)
                        LinearProgressIndicator(progress = { j.optInt("progress").coerceIn(0, 100) / 100f }, modifier = Modifier.fillMaxWidth())
                        if (j.optString("error").isNotBlank()) Text(j.optString("error"), color = MaterialTheme.colorScheme.error)
                        if (j.optString("remoteId").isNotBlank()) Text("Remote ID: ${j.optString("remoteId")}")
                        if (j.optString("state") == "Submitted") Text(if (j.optLong("scheduleAt") > 0L) "Platform accepted the native schedule. Check its scheduled-content list." else "API accepted; processing or review may still be pending.")
                        Row {
                            if (active) TextButton(onClick = { wm.cancelUniqueWork(workName(j)) }) { Text("Cancel") }
                            if (!active && !unsafe && j.optString("state") != "Submitted") TextButton(onClick = {
                                store.update(id, "state" to "Queued", "error" to "")
                                if (j.optString("platform") == "FB_POST") FacebookPostWorker.enqueue(this@MainActivity, j, j.optBoolean("wifi"))
                                else UploadWorker.enqueue(this@MainActivity, j, 0, j.optBoolean("wifi"))
                            }) { Text("Retry") }
                            if (!active) TextButton(onClick = {
                                java.io.File(filesDir, "upload-$id.mp4").delete(); java.io.File(filesDir, "upload-$id.mp4.part").delete()
                                java.io.File(filesDir, "post-$id.img").delete(); java.io.File(filesDir, "post-$id.img.part").delete(); store.remove(id)
                            }) { Text("Remove local record") }
                        }
                    } }
                }
                item { Text("Native schedules are stored by YouTube or Facebook after upload. Photo Stories publish immediately. Do not retry an uncertain Facebook publish without checking the Page.", style = MaterialTheme.typography.bodySmall) }
            }
        }
        if (confirm) AlertDialog(onDismissRequest = { confirm = false }, title = { Text(if (nativeSchedule) "Confirm native scheduling" else "Confirm publishing") },
            text = { Text("${selected.size} video(s) to ${listOfNotNull(if (yt) ytName else null, if (fb) fbName else null).joinToString(" and ")}. YouTube: ${if (yt) (if (nativeSchedule) "private until scheduled" else privacy) else "off"}. Facebook: ${if (fb) "Page Reels" else "off"}. ${if (nativeSchedule) "Platforms will publish at ${dateTimeLabel(nativeScheduleAt)}." else "Upload starts after ${minutes} minute(s)."}") },
            confirmButton = { TextButton(onClick = {
                confirm = false
                val pending = selected.toList(); val pendingDrafts = if (auto) drafts.toList() else emptyList(); queueing = true
                val scheduleAt = if (nativeSchedule) nativeScheduleAt else 0L
                val delayMs = if (nativeSchedule) 0L else (minutes.toLongOrNull() ?: 0) * 60_000L
                val platforms = listOfNotNull(if (yt) "YT" else null, if (fb) "FB" else null)
                val commonTitle = title; val desc = description; val fbDesc = fbDescription; val visibility = privacy; val madeForKids = kids == true; val wifiOnly = wifi
                scope.launch {
                    try {
                        val count = withContext(Dispatchers.IO) {
                            var n = 0
                            for ((index, uri) in pending.withIndex()) for (p in platforms) {
                                val generated = pendingDrafts.getOrNull(index)
                                val filename = contentResolver.query(uri, arrayOf(android.provider.OpenableColumns.DISPLAY_NAME), null, null, null)?.use { if (it.moveToFirst()) it.getString(0) else null } ?: "Video"
                                val job = JSONObject().put("id", UUID.randomUUID().toString()).put("created", System.currentTimeMillis())
                                    .put("platform", p).put("account", store.id(p)).put("accountName", store.name(p)).put("uri", uri.toString())
                                    .put("mime", contentResolver.getType(uri)?.takeIf { it.startsWith("video/") } ?: "video/mp4")
                                    .put("title", (generated?.title ?: commonTitle.ifBlank { filename.substringBeforeLast('.').ifBlank { "Video" } }).take(100))
                                    .put("description", if (p == "FB") generated?.facebook ?: fbDesc.ifBlank { desc } else generated?.description ?: desc)
                                    .put("privacy", if (p == "YT" && scheduleAt > 0L) "private" else visibility).put("kids", madeForKids)
                                    .put("scheduleAt", scheduleAt).put("wifi", wifiOnly).put("state", "Queued").put("progress", 0)
                                store.put(job); rememberQueuedTitle(job.getString("title")); UploadWorker.enqueue(this@MainActivity, job, delayMs, wifiOnly); n++
                            }; n
                        }
                        selected = emptyList(); drafts = emptyList(); draftIndex = 0; message = "$count upload job(s) queued."
                    } catch (_: Exception) { message = "Some jobs may already be queued. Check history before submitting again." } finally { queueing = false }
                }
            }) { Text(if (nativeSchedule) "Schedule" else "Queue") } }, dismissButton = { TextButton(onClick = { confirm = false }) { Text("Back") } })
        if (fbPostConfirm) AlertDialog(onDismissRequest = { fbPostConfirm = false }, title = { Text(if (fbPostSchedule && fbPostType != "PHOTO_STORY") "Schedule Facebook post" else "Publish Facebook content") },
            text = { Text(when (fbPostType) {
                "TEXT" -> if (fbPostSchedule) "Facebook will publish this text post at ${dateTimeLabel(fbPostScheduleAt)}." else "Publish this text post now to $fbName?"
                "PHOTO" -> if (fbPostSchedule) "Facebook will publish this photo post at ${dateTimeLabel(fbPostScheduleAt)}." else "Publish this photo post now to $fbName?"
                else -> "Publish this photo as a Facebook Page Story now? Stories cannot be scheduled through this API flow."
            }) },
            confirmButton = { TextButton(enabled = !fbPostQueueing, onClick = {
                fbPostConfirm = false; fbPostQueueing = true
                val type = fbPostType; val textValue = fbPostText; val imageUri = fbPostImage
                val publishAt = if (fbPostSchedule && type != "PHOTO_STORY") fbPostScheduleAt else 0L
                scope.launch {
                    try {
                        withContext(Dispatchers.IO) {
                            val mime = imageUri?.let { contentResolver.getType(it) }.orEmpty().ifBlank { "image/jpeg" }
                            val job = JSONObject().put("id", UUID.randomUUID().toString()).put("created", System.currentTimeMillis())
                                .put("platform", "FB_POST").put("postType", type).put("account", store.id("FB"))
                                .put("accountName", store.name("FB")).put("text", textValue).put("scheduleAt", publishAt)
                                .put("imageUri", imageUri?.toString().orEmpty()).put("mime", mime)
                                .put("state", "Queued").put("progress", 0).put("stage", "queued")
                            store.put(job); FacebookPostWorker.enqueue(this@MainActivity, job)
                        }
                        fbPostText = ""; fbPostImage = null; fbPostSchedule = false
                        message = if (publishAt > 0L) "Facebook native schedule submitted to queue." else "Facebook post submitted to queue."
                    } catch (_: Exception) { message = "Facebook post could not be queued. Check history before trying again." }
                    finally { fbPostQueueing = false }
                }
            }) { Text(if (fbPostSchedule && fbPostType != "PHOTO_STORY") "Schedule" else "Publish") } },
            dismissButton = { TextButton(onClick = { fbPostConfirm = false }) { Text("Back") } })
    }

    @Composable private fun PuzzleAutomationPanel() {
        val scope = rememberCoroutineScope()
        var apiBase by remember { mutableStateOf(store.puzzleApiBaseUrl()) }
        var pairCode by remember { mutableStateOf("") }
        var sessionToken by remember { mutableStateOf(store.puzzleSession()) }
        var busy by remember { mutableStateOf(false) }
        var summary by remember { mutableStateOf<JSONObject?>(null) }
        var episodeRows by remember { mutableStateOf<List<JSONObject>>(emptyList()) }
        var settings by remember { mutableStateOf(JSONObject().put("paused", false).put("publishEnabled", false)) }
        var workflowStatus by remember { mutableStateOf<JSONObject?>(null) }
        var message by remember { mutableStateOf("") }
        var confirmPublish by remember { mutableStateOf(false) }
        var confirmEnableLive by remember { mutableStateOf(false) }
        val runDate = remember {
            SimpleDateFormat("yyyy-MM-dd", Locale.US).apply {
                timeZone = java.util.TimeZone.getTimeZone("Asia/Dhaka")
            }.format(Date())
        }
        val paired = sessionToken.isNotBlank()
        val paused = settings.optBoolean("paused", false)
        val publishEnabled = settings.optBoolean("publishEnabled", false)

        fun refreshCloud() {
            if (sessionToken.isBlank()) { message = "Pair this device with the Cloud Worker first."; return }
            scope.launch {
                busy = true
                try {
                    val result = withContext(Dispatchers.IO) {
                        val sum = PuzzleAutomationApi.summary(apiBase, sessionToken, runDate)
                        val list = PuzzleAutomationApi.episodes(apiBase, sessionToken, runDate)
                        val config = PuzzleAutomationApi.settings(apiBase, sessionToken)
                        val status = runCatching { PuzzleAutomationApi.workflowStatus(apiBase, sessionToken) }.getOrNull()
                        Triple(sum, list, Pair(config, status))
                    }
                    summary = result.first
                    episodeRows = (0 until result.second.length()).mapNotNull { result.second.optJSONObject(it) }
                    settings = result.third.first
                    workflowStatus = result.third.second
                    message = "Cloud status refreshed for $runDate."
                } catch (e: Exception) {
                    message = e.message ?: "Could not refresh Cloud Automation."
                } finally { busy = false }
            }
        }

        fun saveSettings(nextPaused: Boolean, nextPublishEnabled: Boolean) {
            scope.launch {
                busy = true
                try {
                    settings = withContext(Dispatchers.IO) {
                        PuzzleAutomationApi.updateSettings(apiBase, sessionToken, nextPaused, nextPublishEnabled)
                    }
                    message = if (nextPaused) "Daily automation paused." else if (nextPublishEnabled) "Live publishing enabled at the Cloud control layer." else "Cloud settings updated."
                    refreshCloud()
                } catch (e: Exception) { message = e.message ?: "Could not update Cloud settings." }
                finally { busy = false }
            }
        }

        fun startCloudRun(dryRun: Boolean, publishRequested: Boolean) {
            scope.launch {
                busy = true
                try {
                    val result = withContext(Dispatchers.IO) {
                        PuzzleAutomationApi.run(apiBase, sessionToken, runDate, dryRun, publishRequested)
                    }
                    message = if (publishRequested) "Live publish workflow dispatched. Check the GitHub run before assuming both platforms accepted the posts." else "Dry-run render workflow dispatched. No public posts will be made."
                    workflowStatus = result
                    delay(1800)
                    refreshCloud()
                } catch (e: Exception) { message = e.message ?: "Could not start the Cloud workflow." }
                finally { busy = false }
            }
        }

        ElevatedCard(Modifier.fillMaxWidth()) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("05  Puzzle Automation", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                Text("Cloud rendering • 4 episodes per day • YouTube Shorts + Facebook Reels", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                OutlinedTextField(
                    value = apiBase,
                    onValueChange = { apiBase = it.trim(); store.savePuzzleApiBaseUrl(apiBase) },
                    label = { Text("Cloudflare Worker HTTPS URL") },
                    placeholder = { Text("https://your-worker.workers.dev") },
                    singleLine = true,
                    enabled = !paired,
                    modifier = Modifier.fillMaxWidth()
                )
                if (!paired) {
                    OutlinedTextField(
                        value = pairCode, onValueChange = { pairCode = it.filter { ch -> ch.isLetterOrDigit() }.take(32) },
                        label = { Text("One-time device pairing code") }, singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Button(
                        enabled = !busy && apiBase.startsWith("https://") && pairCode.isNotBlank(),
                        onClick = {
                            scope.launch {
                                busy = true
                                try {
                                    val response = withContext(Dispatchers.IO) {
                                        PuzzleAutomationApi.pair(apiBase, pairCode, "${Build.MANUFACTURER} ${Build.MODEL}".take(80))
                                    }
                                    val token = response.getString("token")
                                    store.savePuzzleApiBaseUrl(apiBase)
                                    store.savePuzzleSession(token)
                                    sessionToken = token
                                    pairCode = ""
                                    message = "Device paired securely. Session is encrypted on this device."
                                    refreshCloud()
                                } catch (e: Exception) { message = e.message ?: "Pairing failed. Check the code and Worker URL." }
                                finally { busy = false }
                            }
                        }, modifier = Modifier.fillMaxWidth()
                    ) { Text(if (busy) "Connecting…" else "Pair this device") }
                    Text("Create a short-lived pairing code using the Cloudflare admin command in the v4 setup guide. Never paste the permanent automation key into this app.", style = MaterialTheme.typography.bodySmall)
                } else {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                        Text("Cloud device connected", color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.SemiBold)
                        TextButton(enabled = !busy, onClick = {
                            scope.launch {
                                busy = true
                                withContext(Dispatchers.IO) { runCatching { PuzzleAutomationApi.revoke(apiBase, sessionToken) } }
                                store.clearPuzzleSession(); sessionToken = ""; summary = null; episodeRows = emptyList(); workflowStatus = null
                                message = "This device has been unpaired."; busy = false
                            }
                        }) { Text("Unpair") }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                        ElevatedCard(Modifier.weight(1f)) { Column(Modifier.padding(10.dp)) {
                            Text("Episodes", style = MaterialTheme.typography.labelSmall)
                            Text("${summary?.optInt("episodes", 0) ?: 0}/4", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                        } }
                        ElevatedCard(Modifier.weight(1f)) { Column(Modifier.padding(10.dp)) {
                            Text("YouTube", style = MaterialTheme.typography.labelSmall)
                            Text("${summary?.optInt("youtube_done", 0) ?: 0}/4", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                        } }
                        ElevatedCard(Modifier.weight(1f)) { Column(Modifier.padding(10.dp)) {
                            Text("Facebook", style = MaterialTheme.typography.labelSmall)
                            Text("${summary?.optInt("facebook_done", 0) ?: 0}/4", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                        } }
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Switch(checked = paused, enabled = !busy, onCheckedChange = { saveSettings(it, publishEnabled) })
                        Column(Modifier.weight(1f)) {
                            Text("Pause daily automation", fontWeight = FontWeight.Medium)
                            Text(if (paused) "Scheduled runs will skip production." else "Daily cloud production is enabled.", style = MaterialTheme.typography.bodySmall)
                        }
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Switch(checked = publishEnabled, enabled = !busy, onCheckedChange = {
                            if (it) confirmEnableLive = true else saveSettings(paused, false)
                        })
                        Column(Modifier.weight(1f)) {
                            Text("Allow live publishing", fontWeight = FontWeight.Medium)
                            Text(if (publishEnabled) "Cloud control permits live publishing; repository settings and platform credentials are still required." else "Off: render and validate only.", style = MaterialTheme.typography.bodySmall)
                        }
                    }
                    Text("Publish slots: 10:00 • 13:00 • 17:00 • 21:00 (Asia/Dhaka)", style = MaterialTheme.typography.bodySmall)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                        OutlinedButton(enabled = !busy, onClick = { refreshCloud() }, modifier = Modifier.weight(1f)) { Text("Refresh") }
                        Button(enabled = !busy && !paused, onClick = { startCloudRun(true, false) }, modifier = Modifier.weight(1f)) { Text("Generate now") }
                    }
                    Button(enabled = !busy && !paused && publishEnabled, onClick = { confirmPublish = true }, modifier = Modifier.fillMaxWidth()) {
                        Text("Publish now (YouTube + Facebook)")
                    }
                    val latest = workflowStatus?.optJSONArray("runs")?.optJSONObject(0)
                    if (latest != null) {
                        Text("Latest workflow: ${latest.optString("status")} • ${latest.optString("conclusion", "running")}", fontWeight = FontWeight.Medium)
                        val runUrl = latest.optString("html_url")
                        if (runUrl.startsWith("https://github.com/")) TextButton(onClick = {
                            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(runUrl)))
                        }) { Text("Open GitHub Actions run") }
                    }
                    Text("Today's episodes • $runDate", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    if (episodeRows.isEmpty()) Text("No episode records yet. Run Generate now after the Cloud Worker and GitHub workflow are configured.", style = MaterialTheme.typography.bodySmall)
                    episodeRows.take(4).forEach { episode ->
                        Column(Modifier.fillMaxWidth().padding(vertical = 4.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text("${episode.optInt("sequence_no", 0)}. ${episode.optString("title")}", fontWeight = FontWeight.SemiBold)
                            Text("${episode.optString("category")} • ${episode.optString("status")} • YT ${episode.optString("youtube_status")} • FB ${episode.optString("facebook_status")}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        HorizontalDivider()
                    }
                }
                if (message.isNotBlank()) Text(message, color = MaterialTheme.colorScheme.primary, style = MaterialTheme.typography.bodySmall)
                if (busy) LinearProgressIndicator(modifier = Modifier.fillMaxWidth())
                Text("Video MP4 files are currently retained as GitHub Actions artifacts. In-app video preview/download requires the optional R2 media-delivery phase; the dashboard will not show a fake preview link.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }

        if (confirmEnableLive) AlertDialog(
            onDismissRequest = { confirmEnableLive = false },
            title = { Text("Enable live publishing?") },
            text = { Text("This allows the Cloud workflow to schedule real posts. YouTube refresh-token credentials, Meta Page credentials, GitHub permissions and the repository's auto-publish setting must also be configured. Start with a dry run and verify all four videos first.") },
            confirmButton = { TextButton(onClick = { confirmEnableLive = false; saveSettings(paused, true) }) { Text("Enable") } },
            dismissButton = { TextButton(onClick = { confirmEnableLive = false }) { Text("Cancel") } }
        )
        if (confirmPublish) AlertDialog(
            onDismissRequest = { confirmPublish = false },
            title = { Text("Confirm live publishing") },
            text = { Text("This will dispatch the Cloud workflow with live publishing requested for all eligible episodes on $runDate. YouTube and Facebook may accept or reject independently. Continue only after checking the preview videos and metadata.") },
            confirmButton = { TextButton(onClick = { confirmPublish = false; startCloudRun(false, true) }) { Text("Dispatch publish") } },
            dismissButton = { TextButton(onClick = { confirmPublish = false }) { Text("Cancel") } }
        )
    }

}
