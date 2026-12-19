package com.spotin.app.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

// Core Dark Violet palette
val ObsidianBg = Color(0xFF0B0714)
val ObsidianSurface = Color(0xFF140E24)
val ObsidianSurfaceElevated = Color(0xFF1C1433)

// Primary & secondary violet accents (ElectricCyan aliased to violet for zero breakages)
val SpotinViolet = Color(0xFF8B5CF6)
val SpotinVioletHover = Color(0xFF7C3AED)
val ElectricCyan = SpotinViolet
val ElectricIndigo = Color(0xFFA78BFA)
val AccentViolet = Color(0xFFA78BFA)

// Category accents
val AccentLiveCoral = Color(0xFFFB7185)
val AccentMoviesAmber = Color(0xFFFBBF24)
val AccentAnimeMagenta = Color(0xFFF472B6)
val AccentSeriesIndigo = Color(0xFFA78BFA)
val AccentEventsEmerald = Color(0xFF34D399)
val AccentCommunityViolet = Color(0xFFC4B5FD)

// High-contrast text & borders
val SpotinTextPrimary = Color(0xFFF5F3FF)
val SpotinTextMuted = Color(0xFFB8B0D4)
val SpotinBorder = Color(0x2EA78BFA) // rgba(167, 139, 250, 0.18)
val SpotinBorderHover = Color(0x73A78BFA) // rgba(167, 139, 250, 0.45)

// Crisp button & chip surface tokens
val SpotinSecondaryButtonBg = Color(0x1F8B5CF6) // rgba(139, 92, 246, 0.12)
val SpotinSecondaryButtonBorder = Color(0x59A78BFA) // rgba(167, 139, 250, 0.35)
val SpotinSecondaryButtonText = Color(0xFFEDE9FE)
val SpotinChipInactiveBg = Color(0xFF1A1230)
val SpotinChipInactiveText = Color(0xFFD6CEFA)

val SpotinSuccess = Color(0xFF34D399)
val SpotinWarning = Color(0xFFFBBF24)
val SpotinDanger = Color(0xFFFB7185)

val SpotinAccentBrush = Brush.linearGradient(
    colors = listOf(SpotinViolet, SpotinVioletHover, AccentViolet)
)

private val SpotinDarkColorScheme = darkColorScheme(
    primary = SpotinViolet,
    onPrimary = Color.White,
    primaryContainer = Color(0xFF2E1E59),
    onPrimaryContainer = SpotinTextPrimary,
    secondary = AccentViolet,
    onSecondary = ObsidianBg,
    secondaryContainer = Color(0xFF241845),
    onSecondaryContainer = SpotinSecondaryButtonText,
    tertiary = AccentCommunityViolet,
    background = ObsidianBg,
    onBackground = SpotinTextPrimary,
    surface = ObsidianSurface,
    onSurface = SpotinTextPrimary,
    surfaceVariant = ObsidianSurfaceElevated,
    onSurfaceVariant = SpotinTextMuted,
    outline = SpotinBorder,
    outlineVariant = Color(0x3DA78BFA),
    error = SpotinDanger,
    onError = ObsidianBg,
)

private val SpotinTypography = Typography(
    displaySmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 28.sp,
        lineHeight = 34.sp,
        letterSpacing = (-0.5).sp,
        color = SpotinTextPrimary,
    ),
    headlineSmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 22.sp,
        lineHeight = 28.sp,
        letterSpacing = (-0.25).sp,
        color = SpotinTextPrimary,
    ),
    titleLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 18.sp,
        lineHeight = 24.sp,
        color = SpotinTextPrimary,
    ),
    titleMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 15.sp,
        lineHeight = 21.sp,
        color = SpotinTextPrimary,
    ),
    bodyMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 14.sp,
        lineHeight = 20.sp,
        color = SpotinTextMuted,
    ),
    bodySmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 12.sp,
        lineHeight = 17.sp,
        color = SpotinTextMuted,
    ),
    labelLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 13.sp,
        lineHeight = 18.sp,
    ),
    labelSmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Medium,
        fontSize = 11.sp,
        lineHeight = 14.sp,
    ),
)

private val SpotinShapes = Shapes(
    small = RoundedCornerShape(12.dp),
    medium = RoundedCornerShape(18.dp),
    large = RoundedCornerShape(24.dp),
)

@Composable
fun SpotinTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = SpotinDarkColorScheme,
        typography = SpotinTypography,
        shapes = SpotinShapes,
        content = content,
    )
}
