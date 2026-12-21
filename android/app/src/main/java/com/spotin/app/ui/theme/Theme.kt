package com.spotin.app.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

// Core Pitch Black + Smoked Glass palette
val ObsidianBg = Color(0xFF000000)
val ObsidianSurface = Color(0xFF0E0D14)
val ObsidianSurfaceElevated = Color(0xFF15131E)

// Liquid Glass surface & hairline border tokens
val SpotinGlassSurface = Color(0x9E12101A)     // rgba(18, 16, 26, 0.62)
val SpotinGlassSolid = Color(0xE60E0C14)       // rgba(14, 12, 20, 0.90)
val SpotinGlassBorder = Color(0x1FFFFFFF)      // rgba(255, 255, 255, 0.12)
val SpotinCardGlass = Color(0x0AFFFFFF)        // rgba(255, 255, 255, 0.04)
val SpotinCardBorder = Color(0x17FFFFFF)       // rgba(255, 255, 255, 0.09)
val SpotinButtonRim = Color(0x38FFFFFF)        // rgba(255, 255, 255, 0.22)

// Floating capsule dock & edge-to-edge glass top bar tokens
val SpotinFloatingDockBg = Color(0xD112101A)   // #12101A @ 82%
val SpotinFloatingDockBorder = Color(0x1FFFFFFF) // white @ 12%
val SpotinDockActiveBg = Color(0x478B5CF6)     // #8B5CF6 @ 28%
val SpotinDockActiveBorder = Color(0x73A78BFA) // #A78BFA @ 45%
val SpotinDockInactiveTint = Color(0xA6B4B0C8) // #B4B0C8 @ 65%
val SpotinTopBarBg = Color(0xB8000000)         // #000000 @ 72%
val SpotinTopBarHairline = Color(0x14FFFFFF)   // white @ 8%
val SpotinIconPillBg = Color(0x12FFFFFF)       // white @ 7%
val SpotinIconPillBorder = Color(0x1FFFFFFF)   // white @ 12%

// Frosted pill chip tokens
val SpotinPillActiveBg = Color(0x478B5CF6)     // #8B5CF6 @ 28%
val SpotinPillActiveBorder = Color(0x73A78BFA) // #A78BFA @ 45%
val SpotinPillInactiveBg = Color(0x0FFFFFFF)   // white @ 6%
val SpotinPillInactiveBorder = Color(0x1FFFFFFF) // white @ 12%

// Light Mode glass parity tokens
val SpotinLightBg = Color(0xFFF6F4FB)
val SpotinLightSurface = Color(0xFFFFFFFF)
val SpotinLightGlassSurface = Color(0xD9FFFFFF) // white @ 85%
val SpotinLightGlassBorder = Color(0x296D28D9)  // soft violet hairline
val SpotinLightTextPrimary = Color(0xFF161028)
val SpotinLightTextMuted = Color(0xFF5A4E78)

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

// High-contrast text & crisp hairline borders
val SpotinTextPrimary = Color(0xFFF8F7FF)
val SpotinTextMuted = Color(0xFFB4B0C8)
val SpotinBorder = Color(0x1AFFFFFF)      // rgba(255, 255, 255, 0.10)
val SpotinBorderHover = Color(0x38FFFFFF) // rgba(255, 255, 255, 0.22)

// Frosted pill button & chip surface tokens
val SpotinSecondaryButtonBg = Color(0x0FFFFFFF)     // rgba(255, 255, 255, 0.06)
val SpotinSecondaryButtonBorder = Color(0x24FFFFFF) // rgba(255, 255, 255, 0.14)
val SpotinSecondaryButtonText = Color(0xFFF8F7FF)
val SpotinChipInactiveBg = Color(0x0FFFFFFF)        // rgba(255, 255, 255, 0.06)
val SpotinChipInactiveText = Color(0xFFD6D2EB)

val SpotinSuccess = Color(0xFF34D399)
val SpotinWarning = Color(0xFFFBBF24)
val SpotinDanger = Color(0xFFFB7185)

val SpotinAccentBrush = Brush.linearGradient(
    colors = listOf(Color(0xD18B5CF6), Color(0xE06D28D9))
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
    outlineVariant = SpotinGlassBorder,
    error = SpotinDanger,
    onError = ObsidianBg,
)

private val SpotinLightColorScheme = lightColorScheme(
    primary = SpotinVioletHover,
    onPrimary = Color.White,
    primaryContainer = Color(0xFFEEE9FA),
    onPrimaryContainer = SpotinLightTextPrimary,
    secondary = SpotinViolet,
    onSecondary = Color.White,
    secondaryContainer = Color(0xFFEFEAFD),
    onSecondaryContainer = Color(0xFF4C1D95),
    tertiary = SpotinViolet,
    background = SpotinLightBg,
    onBackground = SpotinLightTextPrimary,
    surface = SpotinLightSurface,
    onSurface = SpotinLightTextPrimary,
    surfaceVariant = Color(0xFFEEE9FA),
    onSurfaceVariant = SpotinLightTextMuted,
    outline = SpotinLightGlassBorder,
    outlineVariant = Color(0x1F6D28D9),
    error = Color(0xFFE11D48),
    onError = Color.White,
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
fun SpotinTheme(
    darkTheme: Boolean = true,
    content: @Composable () -> Unit,
) {
    MaterialTheme(
        colorScheme = if (darkTheme) SpotinDarkColorScheme else SpotinLightColorScheme,
        typography = SpotinTypography,
        shapes = SpotinShapes,
        content = content,
    )
}
