package com.socialupload.pro.v5

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import org.json.JSONObject
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

class Store(context: Context) {
    private val prefs = context.getSharedPreferences("queue_v5", Context.MODE_PRIVATE)
    private val auth = context.getSharedPreferences("accounts_v5", Context.MODE_PRIVATE)
    private val keyAlias = "social-upload-pro-v5"
    private fun key(): SecretKey = synchronized(lock) {
        val ks = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (ks.getKey(keyAlias, null) as? SecretKey) ?: KeyGenerator.getInstance("AES", "AndroidKeyStore").run {
            init(KeyGenParameterSpec.Builder(keyAlias, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build()); generateKey()
        }
    }
    private fun encrypt(value: String): String {
        val c = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.ENCRYPT_MODE, key()) }
        return Base64.encodeToString(c.iv + c.doFinal(value.toByteArray(Charsets.UTF_8)), Base64.NO_WRAP)
    }
    private fun decrypt(value: String): String {
        val bytes = Base64.decode(value, Base64.NO_WRAP)
        val c = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, bytes.copyOfRange(0, 12))) }
        return String(c.doFinal(bytes.copyOfRange(12, bytes.size)), Charsets.UTF_8)
    }
    fun connect(platform: String, id: String, name: String, token: String) {
        val e = auth.edit().putString("$platform.id", id).putString("$platform.name", name)
        if (platform == "FB") e.putString("FB.token", encrypt(token))
        check(e.commit())
    }
    fun id(p: String) = auth.getString("$p.id", "") ?: ""
    fun name(p: String) = auth.getString("$p.name", "") ?: ""
    fun token() = auth.getString("FB.token", null)?.let { decrypt(it) } ?: ""
    fun savePuzzleApiBaseUrl(url: String) { auth.edit().putString("PUZZLE.base", url.trim().trimEnd('/')).commit() }
    fun puzzleApiBaseUrl() = auth.getString("PUZZLE.base", "") ?: ""
    fun savePuzzleSession(token: String) { auth.edit().putString("PUZZLE.session", encrypt(token)).commit() }
    fun puzzleSession() = auth.getString("PUZZLE.session", null)?.let { runCatching { decrypt(it) }.getOrNull() }.orEmpty()
    fun clearPuzzleSession() { auth.edit().remove("PUZZLE.session").commit() }
    fun disconnect(p: String) { auth.edit().remove("$p.id").remove("$p.name").remove("$p.token").commit() }
    fun put(j: JSONObject) = synchronized(lock) { check(prefs.edit().putString(j.getString("id"), j.toString()).commit()) }
    fun get(id: String): JSONObject? = synchronized(lock) { prefs.getString(id, null)?.let { JSONObject(it) } }
    fun update(id: String, vararg pairs: Pair<String, Any>): JSONObject? = synchronized(lock) {
        get(id)?.apply { pairs.forEach { put(it.first, it.second) }; this@Store.put(this) }
    }
    fun all() = synchronized(lock) { prefs.all.values.mapNotNull { runCatching { JSONObject(it as String) }.getOrNull() }.sortedByDescending { it.optLong("created") } }
    fun remove(id: String) = synchronized(lock) { prefs.edit().remove(id).commit() }
    companion object { private val lock = Any() }
}
