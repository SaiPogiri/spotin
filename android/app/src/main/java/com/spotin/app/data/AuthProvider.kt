package com.spotin.app.data

import com.spotin.app.config.AppConfig

enum class UserRole {
    USER,
    ORGANIZER,
    ADMIN,
}

data class AuthSession(
    val userId: String,
    val displayName: String,
    val email: String,
    val role: UserRole = UserRole.USER,
)

/**
 * Swappable authentication provider contract for Android.
 * Defaults to Guest Mode with optional Web sign-in handoff (`/?auth=signin`).
 * Replace this implementation to integrate native Firebase Auth, Supabase Auth,
 * or a custom OAuth/token backend without touching Compose screens.
 */
interface AuthProvider {
    val providerId: String
    val currentSession: AuthSession?
    val webSignInUrl: String
    suspend fun signOut()
}

class GuestWebHandoffAuthProvider : AuthProvider {
    override val providerId: String = AppConfig.AUTH_PROVIDER
    override val currentSession: AuthSession? = null
    override val webSignInUrl: String = "${AppConfig.PUBLIC_APP_URL}/?auth=signin"
    override suspend fun signOut() = Unit
}
