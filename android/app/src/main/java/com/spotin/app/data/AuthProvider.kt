package com.spotin.app.data

import android.content.Context
import com.spotin.app.BuildConfig
import com.spotin.app.config.AppConfig
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject

enum class UserRole {
    USER,
    ORGANIZER,
    ADMIN,
}

data class AuthSession(
    val userId: String,
    val displayName: String,
    val email: String,
    val sessionSecret: String? = null,
    val role: UserRole = UserRole.USER,
)

/**
 * Swappable authentication provider contract for Android.
 * Uses Appwrite REST email/password sessions with X-Appwrite-Session
 * (zero admin keys, zero hardcoded secrets) and falls back cleanly to Guest Mode.
 */
interface AuthProvider {
    val providerId: String
    val currentSession: AuthSession?
    val webSignInUrl: String
    val isConfigured: Boolean
    suspend fun restoreSession(): AuthSession?
    suspend fun signIn(email: String, password: String): Result<AuthSession>
    suspend fun signUp(name: String, email: String, password: String): Result<AuthSession>
    suspend fun signOut()
}

class GuestWebHandoffAuthProvider : AuthProvider {
    override val providerId: String = AppConfig.AUTH_PROVIDER
    override val currentSession: AuthSession? = null
    override val webSignInUrl: String = "${AppConfig.PUBLIC_APP_URL}/?auth=signin"
    override val isConfigured: Boolean = false
    override suspend fun restoreSession(): AuthSession? = null
    override suspend fun signIn(email: String, password: String): Result<AuthSession> =
        Result.failure(IllegalStateException("Native sign-in is not configured in this build."))
    override suspend fun signUp(name: String, email: String, password: String): Result<AuthSession> =
        Result.failure(IllegalStateException("Native sign-up is not configured in this build."))
    override suspend fun signOut() = Unit
}

class AppwriteRestAuthProvider(
    context: Context,
) : AuthProvider {
    private val prefs = context.applicationContext.getSharedPreferences("spotin_auth_prefs", Context.MODE_PRIVATE)
    private val endpoint = BuildConfig.BACKEND_ENDPOINT.trim().trimEnd('/')
    private val projectId = BuildConfig.BACKEND_PROJECT_ID.trim()
    private val jsonMediaType = "application/json; charset=utf-8".toMediaType()

    private val client = OkHttpClient.Builder()
        .connectTimeout(10, TimeUnit.SECONDS)
        .readTimeout(15, TimeUnit.SECONDS)
        .retryOnConnectionFailure(true)
        .build()

    override val providerId: String = AppConfig.AUTH_PROVIDER
    override val webSignInUrl: String = "${AppConfig.PUBLIC_APP_URL}/?auth=signin"
    override val isConfigured: Boolean
        get() = endpoint.startsWith("https://") && projectId.isNotEmpty()

    @Volatile
    private var cachedSession: AuthSession? = readStoredSession()

    override val currentSession: AuthSession?
        get() = cachedSession

    private fun readStoredSession(): AuthSession? {
        val userId = prefs.getString(KEY_USER_ID, null)?.takeIf { it.isNotBlank() } ?: return null
        val secret = prefs.getString(KEY_SESSION_SECRET, null)?.takeIf { it.isNotBlank() } ?: return null
        val email = prefs.getString(KEY_EMAIL, "").orEmpty()
        val displayName = prefs.getString(KEY_NAME, "")?.takeIf { it.isNotBlank() }
            ?: email.substringBefore("@").ifBlank { "Spotin Member" }
        return AuthSession(
            userId = userId,
            displayName = displayName,
            email = email,
            sessionSecret = secret,
        )
    }

    private fun saveSession(session: AuthSession) {
        cachedSession = session
        prefs.edit()
            .putString(KEY_USER_ID, session.userId)
            .putString(KEY_NAME, session.displayName)
            .putString(KEY_EMAIL, session.email)
            .putString(KEY_SESSION_SECRET, session.sessionSecret.orEmpty())
            .apply()
    }

    private fun clearSession() {
        cachedSession = null
        prefs.edit()
            .remove(KEY_USER_ID)
            .remove(KEY_NAME)
            .remove(KEY_EMAIL)
            .remove(KEY_SESSION_SECRET)
            .apply()
    }

    private fun extractErrorMessage(body: String?, fallback: String): String {
        if (body.isNullOrBlank()) return fallback
        return try {
            JSONObject(body).optString("message").takeIf { it.isNotBlank() } ?: fallback
        } catch (_: Exception) {
            fallback
        }
    }

    override suspend fun restoreSession(): AuthSession? = withContext(Dispatchers.IO) {
        val stored = readStoredSession() ?: return@withContext null
        val secret = stored.sessionSecret ?: return@withContext null
        if (!isConfigured) return@withContext stored
        try {
            val req = Request.Builder()
                .url("$endpoint/account")
                .get()
                .header("X-Appwrite-Project", projectId)
                .header("X-Appwrite-Session", secret)
                .header("Accept", "application/json")
                .build()
            client.newCall(req).execute().use { res ->
                if (res.code == 401 || res.code == 403) {
                    clearSession()
                    return@withContext null
                }
                if (!res.isSuccessful) {
                    return@withContext stored
                }
                val json = JSONObject(res.body?.string() ?: return@withContext stored)
                val userId = json.optString("\$id").ifBlank { stored.userId }
                val email = json.optString("email").ifBlank { stored.email }
                val name = json.optString("name").ifBlank {
                    email.substringBefore("@").ifBlank { stored.displayName }
                }
                val refreshed = AuthSession(
                    userId = userId,
                    displayName = name,
                    email = email,
                    sessionSecret = secret,
                )
                saveSession(refreshed)
                refreshed
            }
        } catch (_: Exception) {
            // Keep cached session while offline so user stays signed in.
            stored
        }
    }

    override suspend fun signIn(email: String, password: String): Result<AuthSession> = withContext(Dispatchers.IO) {
        if (!isConfigured) {
            return@withContext Result.failure(
                IllegalStateException("Account sign-in isn't configured in this build yet."),
            )
        }
        val cleanEmail = email.trim()
        if (!cleanEmail.contains("@") || !cleanEmail.contains(".")) {
            return@withContext Result.failure(IllegalArgumentException("Enter a valid email address."))
        }
        if (password.isEmpty()) {
            return@withContext Result.failure(IllegalArgumentException("Enter your password."))
        }
        try {
            val payload = JSONObject()
                .put("email", cleanEmail)
                .put("password", password)
                .toString()
            val req = Request.Builder()
                .url("$endpoint/account/sessions/email")
                .post(payload.toRequestBody(jsonMediaType))
                .header("X-Appwrite-Project", projectId)
                .header("Content-Type", "application/json")
                .header("Accept", "application/json")
                .build()

            val sessionJson: JSONObject
            val sessionHeaderSecret: String?
            client.newCall(req).execute().use { res ->
                val raw = res.body?.string()
                if (!res.isSuccessful || raw.isNullOrBlank()) {
                    return@withContext Result.failure(
                        IllegalStateException(
                            extractErrorMessage(raw, "Invalid email or password. Please try again."),
                        ),
                    )
                }
                sessionJson = JSONObject(raw)
                val jsonSecret = sessionJson.optString("secret").takeIf { it.isNotBlank() }
                val fallbackCookieSecret = res.header("X-Fallback-Cookies")?.let { cookieJson ->
                    try {
                        val obj = JSONObject(cookieJson)
                        obj.optString("a_session_$projectId").takeIf { it.isNotBlank() }
                            ?: obj.optString("a_session_${projectId}_legacy").takeIf { it.isNotBlank() }
                            ?: obj.keys().asSequence()
                                .firstOrNull { it.startsWith("a_session_") }
                                ?.let { obj.optString(it).takeIf { v -> v.isNotBlank() } }
                    } catch (_: Exception) {
                        null
                    }
                }
                val setCookieSecret = res.headers("Set-Cookie")
                    .firstOrNull { it.startsWith("a_session_$projectId=") || it.startsWith("a_session_") }
                    ?.substringAfter("=")
                    ?.substringBefore(";")
                    ?.trim()
                    ?.takeIf { it.isNotBlank() }
                sessionHeaderSecret = jsonSecret ?: fallbackCookieSecret ?: setCookieSecret
            }

            val secret = sessionHeaderSecret
                ?: return@withContext Result.failure(
                    IllegalStateException("Session token was not returned by server. Please try again."),
                )
            val fallbackUserId = sessionJson.optString("userId")
            var resolvedUserId = fallbackUserId
            var resolvedName = cleanEmail.substringBefore("@").ifBlank { "Spotin Member" }
            var resolvedEmail = cleanEmail

            // Fetch account profile for display name & canonical ID
            val acctReq = Request.Builder()
                .url("$endpoint/account")
                .get()
                .header("X-Appwrite-Project", projectId)
                .header("X-Appwrite-Session", secret)
                .header("Accept", "application/json")
                .build()
            try {
                client.newCall(acctReq).execute().use { acctRes ->
                    if (acctRes.isSuccessful) {
                        val acctRaw = acctRes.body?.string()
                        if (!acctRaw.isNullOrBlank()) {
                            val acct = JSONObject(acctRaw)
                            resolvedUserId = acct.optString("\$id").ifBlank { fallbackUserId }
                            resolvedEmail = acct.optString("email").ifBlank { cleanEmail }
                            resolvedName = acct.optString("name").ifBlank { resolvedName }
                        }
                    }
                }
            } catch (_: Exception) {
                // Non-fatal: fallbackUserId and email prefix still work.
            }

            if (resolvedUserId.isBlank()) {
                return@withContext Result.failure(
                    IllegalStateException("Could not read your account ID. Please try again."),
                )
            }

            val session = AuthSession(
                userId = resolvedUserId,
                displayName = resolvedName.take(120),
                email = resolvedEmail,
                sessionSecret = secret,
            )
            saveSession(session)
            Result.success(session)
        } catch (e: Exception) {
            Result.failure(
                IllegalStateException("Couldn't reach Spotin servers. Check your connection and retry."),
            )
        }
    }

    override suspend fun signUp(name: String, email: String, password: String): Result<AuthSession> =
        withContext(Dispatchers.IO) {
            if (!isConfigured) {
                return@withContext Result.failure(
                    IllegalStateException("Account creation isn't configured in this build yet."),
                )
            }
            val cleanName = name.trim().take(120)
            val cleanEmail = email.trim()
            if (cleanName.length < 2) {
                return@withContext Result.failure(IllegalArgumentException("Enter your name (at least 2 characters)."))
            }
            if (!cleanEmail.contains("@") || !cleanEmail.contains(".")) {
                return@withContext Result.failure(IllegalArgumentException("Enter a valid email address."))
            }
            if (password.length < 8) {
                return@withContext Result.failure(IllegalArgumentException("Password must be at least 8 characters."))
            }
            try {
                val payload = JSONObject()
                    .put("userId", "unique()")
                    .put("email", cleanEmail)
                    .put("password", password)
                    .put("name", cleanName)
                    .toString()
                val req = Request.Builder()
                    .url("$endpoint/account")
                    .post(payload.toRequestBody(jsonMediaType))
                    .header("X-Appwrite-Project", projectId)
                    .header("Content-Type", "application/json")
                    .header("Accept", "application/json")
                    .build()
                client.newCall(req).execute().use { res ->
                    val raw = res.body?.string()
                    if (!res.isSuccessful) {
                        return@withContext Result.failure(
                            IllegalStateException(
                                extractErrorMessage(raw, "Could not create account. Please try again."),
                            ),
                        )
                    }
                }
            } catch (_: Exception) {
                return@withContext Result.failure(
                    IllegalStateException("Couldn't reach Spotin servers. Check your connection and retry."),
                )
            }
            signIn(cleanEmail, password)
        }

    override suspend fun signOut() = withContext(Dispatchers.IO) {
        val secret = cachedSession?.sessionSecret
        clearSession()
        if (!secret.isNullOrBlank() && isConfigured) {
            try {
                val req = Request.Builder()
                    .url("$endpoint/account/sessions/current")
                    .delete()
                    .header("X-Appwrite-Project", projectId)
                    .header("X-Appwrite-Session", secret)
                    .build()
                client.newCall(req).execute().close()
            } catch (_: Exception) {
                // Local session is already cleared.
            }
        }
    }

    companion object {
        private const val KEY_USER_ID = "user_id"
        private const val KEY_NAME = "display_name"
        private const val KEY_EMAIL = "email"
        private const val KEY_SESSION_SECRET = "session_secret"
    }
}
