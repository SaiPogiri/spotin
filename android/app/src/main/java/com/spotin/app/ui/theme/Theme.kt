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

val ObsidianBg = Color(0xFF07090F)
val ObsidianSurface = Color(0xFF0E131F)
val ObsidianSurfaceElevated = Color(0xFF151C2C)
val ElectricCyan = Color(0xFF22D3EE)
val ElectricIndigo = Color(0xFF818CF8)
val AccentViolet = Color(0xFFA78BFA)
val AccentLiveCoral = Color(0xFFFB7185)
val AccentMoviesAmber = Color(0xFFFBBF24)
val AccentAnimeMagenta = Color(0xFFF472B6)
val AccentSeriesIndigo = Color(0xFF818CF8)
val AccentEventsEmerald = Color(0xFF34D399)
val AccentCommunityViolet = Color(0xFFC084FC)
val SpotinTextPrimary = Color(0xFFF4F7FB)
val SpotinTextMuted = Color(0xFF8B9BB4)
val SpotinBorder = Color(0x14FFFFFF)
val SpotinSuccess = Color(0xFF34D399)
val SpotinWarning = Color(0xFFFBBF24)
val SpotinDanger = Color(0xFFFB7185)

val SpotinAccentBrush = Brush.linearGradient(
    colors = listOf(ElectricCyan, AccentViolet)
)

private val SpotinDarkColorScheme = darkColorScheme(
    primary = ElectricCyan,
    onPrimary = ObsidianBg,
    primaryContainer = Color(0xFF0E3A47),
    onPrimaryContainer = SpotinTextPrimary,
    secondary = ElectricIndigo,
    onSecondary = ObsidianBg,
    secondaryContainer = Color(0xFF232853),
    onSecondaryContainer = SpotinTextPrimary,
    tertiary = ElectricIndigo,
    background = ObsidianBg,
    onBackground = SpotinTextPrimary,
    surface = ObsidianSurface,
    onSurface = SpotinTextPrimary,
    surfaceVariant = ObsidianSurfaceElevated,
    onSurfaceVariant = SpotinTextMuted,
    outline = SpotinBorder,
    outlineVariant = Color(0x1894A3B8),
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
