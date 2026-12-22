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
val SpotinGlassSurface = Color(0x8A0C0A14)     // rgba(12, 10, 20, 0.54)
val SpotinGlassSolid = Color(0xD60E0C16)       // rgba(14, 12, 22, 0.84) text-heavy readability guardrail
val SpotinGlassTextPanelFill = SpotinGlassSolid
val SpotinGlassBorder = Color(0x24FFFFFF)      // rgba(255, 255, 255, 0.14)
val SpotinCardGlass = Color(0x75100C1C)        // rgba(16, 12, 28, 0.46)
val SpotinGlassCardFill = SpotinCardGlass
val SpotinCardBorder = Color(0x29FFFFFF)       // fallback hairline
val SpotinGlassInnerHighlight = Color(0x29FFFFFF) // rgba(255, 255, 255, 0.16)
val SpotinButtonRim = Color(0x42FFFFFF)        // rgba(255, 255, 255, 0.26)

// Floating capsule dock & edge-to-edge glass top bar tokens
val SpotinFloatingDockBg = Color(0xDB0A0812)   // #0A0812 @ 86%
val SpotinFloatingDockBorder = Color(0x2EFFFFFF) // white @ 18%
val SpotinDockActiveBg = Color(0x528B5CF6)     // #8B5CF6 @ 32%
val SpotinDockActiveBorder = Color(0x8CA78BFA) // #A78BFA @ 55%
val SpotinDockInactiveTint = Color(0xB8B8B3CC) // #B8B3CC @ 72%
val SpotinTopBarBg = Color(0x8A0A0812)         // #0A0812 @ 54%
val SpotinTopBarHairline = Color(0x1CFFFFFF)   // white @ 11%
val SpotinIconPillBg = Color(0x14FFFFFF)       // white @ 8%
val SpotinIconPillBorder = Color(0x26FFFFFF)   // white @ 15%

// Frosted pill chip tokens
val SpotinPillActiveBg = Color(0x528B5CF6)     // #8B5CF6 @ 32%
val SpotinPillActiveBorder = Color(0x8CA78BFA) // #A78BFA @ 55%
val SpotinPillInactiveBg = Color(0x0FFFFFFF)   // white @ 6%
val SpotinPillInactiveBorder = Color(0x24FFFFFF) // white @ 14%

// Chromatic per-tab ambient glass accents
data class SpotinTabAccent(
    val primary: Color,
    val secondary: Color,
    val glowA: Color,
    val glowB: Color,
    val borderTint: Color,
    val activePillBg: Color,
    val activePillBrush: Brush,
    val activeBorder: Color,
    val buttonBrush: Brush,
)

fun tabAccentForRoute(route: String?): SpotinTabAccent = when (route) {
    "entertainment" -> SpotinTabAccent(
        primary = Color(0xFFFBBF24),
        secondary = Color(0xFFF472B6),
        glowA = Color(0x47FBBF24), // ~28%
        glowB = Color(0x42F472B6), // ~26%
        borderTint = Color(0x42F472B6),
        activePillBg = Color(0x66F472B6),
        activePillBrush = Brush.linearGradient(
            listOf(Color(0x8CFBBF24), Color(0x8CF472B6))
        ),
        activeBorder = Color(0x8CFBBF24),
        buttonBrush = Brush.linearGradient(
            listOf(Color(0xCCFBBF24), Color(0xD1F472B6))
        ),
    )
    "sports" -> SpotinTabAccent(
        primary = Color(0xFFFB7185),
        secondary = Color(0xFFF97316),
        glowA = Color(0x4CFB7185), // ~30%
        glowB = Color(0x42F97316), // ~26%
        borderTint = Color(0x47FB7185),
        activePillBg = Color(0x66FB7185),
        activePillBrush = Brush.linearGradient(
            listOf(Color(0x94FB7185), Color(0x80F97316))
        ),
        activeBorder = Color(0x94FB7185),
        buttonBrush = Brush.linearGradient(
            listOf(Color(0xD6FB7185), Color(0xC7F97316))
        ),
    )
    "nearby" -> SpotinTabAccent(
        primary = Color(0xFF34D399),
        secondary = Color(0xFF14B8A6),
        glowA = Color(0x4734D399), // ~28%
        glowB = Color(0x4014B8A6), // ~25%
        borderTint = Color(0x4234D399),
        activePillBg = Color(0x6634D399),
        activePillBrush = Brush.linearGradient(
            listOf(Color(0x8C34D399), Color(0x8014B8A6))
        ),
        activeBorder = Color(0x8C34D399),
        buttonBrush = Brush.linearGradient(
            listOf(Color(0xCC34D399), Color(0xD114B8A6))
        ),
    )
    "profile" -> SpotinTabAccent(
        primary = Color(0xFF818CF8),
        secondary = Color(0xFFA78BFA),
        glowA = Color(0x47818CF8), // ~28%
        glowB = Color(0x42A78BFA), // ~26%
        borderTint = Color(0x42818CF8),
        activePillBg = Color(0x66818CF8),
        activePillBrush = Brush.linearGradient(
            listOf(Color(0x91818CF8), Color(0x85A78BFA))
        ),
        activeBorder = Color(0x94A78BFA),
        buttonBrush = Brush.linearGradient(
            listOf(Color(0xD1818CF8), Color(0xCCA78BFA))
        ),
    )
    else -> SpotinTabAccent( // "home" default
        primary = Color(0xFF8B5CF6),
        secondary = Color(0xFF06B6D4),
        glowA = Color(0x4C8B5CF6), // ~30%
        glowB = Color(0x4006B6D4), // ~25%
        borderTint = Color(0x3D8B5CF6),
        activePillBg = Color(0x668B5CF6),
        activePillBrush = Brush.linearGradient(
            listOf(Color(0x948B5CF6), Color(0x7A06B6D4))
        ),
        activeBorder = Color(0x94A78BFA),
        buttonBrush = Brush.linearGradient(
            listOf(Color(0xD18B5CF6), Color(0xB806B6D4))
        ),
    )
}

val LocalSpotinTabAccent = androidx.compose.runtime.staticCompositionLocalOf {
    tabAccentForRoute("home")
}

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
