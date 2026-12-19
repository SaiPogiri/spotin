package com.spotin.app.ui.components

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/**
 * Unique compact animated SpotinBot mascot orb matching Web's Dark Violet bot mark.
 * Includes a gentle float bob, pulsing aura ring, antenna beacon glint, and periodic eye blink.
 */
@Composable
fun SpotinBotFab(
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val transition = rememberInfiniteTransition(label = "spotinBotFab")
    val floatY by transition.animateFloat(
        initialValue = 0f,
        targetValue = -3.5f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1600, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "floatY",
    )
    val auraScale by transition.animateFloat(
        initialValue = 1.0f,
        targetValue = 1.18f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1300, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "auraScale",
    )
    val auraAlpha by transition.animateFloat(
        initialValue = 0.25f,
        targetValue = 0.55f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1300, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "auraAlpha",
    )

    Box(
        modifier = modifier
            .size(52.dp)
            .graphicsLayer { translationY = floatY }
            .semantics { contentDescription = "Open SpotinBot" },
        contentAlignment = Alignment.Center,
    ) {
        Box(
            modifier = Modifier
                .size(46.dp)
                .scale(auraScale)
                .alpha(auraAlpha)
                .clip(CircleShape)
                .background(
                    Brush.radialGradient(
                        colors = listOf(Color(0xFF8B5CF6), Color.Transparent),
                    ),
                ),
        )
        Box(
            modifier = Modifier
                .size(46.dp)
                .clip(CircleShape)
                .background(Color(0xFF140E24))
                .border(1.5.dp, Color(0x88C4B5FD), CircleShape)
                .clickable(onClick = onClick),
            contentAlignment = Alignment.Center,
        ) {
            SpotinBotMascot(size = 33.dp, isThinking = false)
        }
    }
}

@Composable
fun SpotinBotMascot(
    size: Dp = 32.dp,
    isThinking: Boolean = false,
) {
    val transition = rememberInfiniteTransition(label = "spotinBotMascot")
    val blinkPhase by transition.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 4600),
            repeatMode = RepeatMode.Restart,
        ),
        label = "blink",
    )
    val antennaAlpha by transition.animateFloat(
        initialValue = 1f,
        targetValue = 0.5f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1000, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "antenna",
    )
    val eyeScaleY = if (blinkPhase in 0.43f..0.47f) 0.16f else 1f
    val accentDot = if (isThinking) Color(0xFFFBBF24) else Color(0xFF34D399)
    val eyeColor = if (isThinking) Color(0xFFFBBF24) else Color(0xFFE9D5FF)

    Canvas(modifier = Modifier.size(size)) {
        val sx = this.size.width / 40f
        val sy = this.size.height / 40f

        // Antenna stem & beacon
        drawLine(
            color = Color(0xFFDDD6FE),
            start = Offset(20f * sx, 6.8f * sy),
            end = Offset(20f * sx, 11f * sy),
            strokeWidth = 1.9f * sx,
            cap = StrokeCap.Round,
        )
        drawCircle(
            color = accentDot.copy(alpha = antennaAlpha),
            radius = 2.4f * sx,
            center = Offset(20f * sx, 5.2f * sy),
        )
        drawCircle(
            color = Color.White.copy(alpha = 0.85f),
            radius = 0.8f * sx,
            center = Offset(19.3f * sx, 4.5f * sy),
        )

        // Side ear-pods
        drawRoundRect(
            color = Color(0xFFA78BFA),
            topLeft = Offset(4.6f * sx, 18.2f * sy),
            size = Size(3.4f * sx, 7.6f * sy),
            cornerRadius = CornerRadius(1.7f * sx, 1.7f * sy),
        )
        drawRoundRect(
            color = Color(0xFFA78BFA),
            topLeft = Offset(32f * sx, 18.2f * sy),
            size = Size(3.4f * sx, 7.6f * sy),
            cornerRadius = CornerRadius(1.7f * sx, 1.7f * sy),
        )

        // Outer pin-visor robot head
        val shell = Path().apply {
            moveTo(14.5f * sx, 10.6f * sy)
            lineTo(25.5f * sx, 10.6f * sy)
            cubicTo(29.4f * sx, 10.6f * sy, 32.5f * sx, 13.7f * sy, 32.5f * sx, 17.6f * sy)
            lineTo(32.5f * sx, 24.6f * sy)
            cubicTo(32.5f * sx, 28.5f * sy, 29.4f * sx, 31.6f * sy, 25.5f * sx, 31.6f * sy)
            lineTo(22.7f * sx, 31.6f * sy)
            lineTo(20f * sx, 35.1f * sy)
            lineTo(17.3f * sx, 31.6f * sy)
            lineTo(14.5f * sx, 31.6f * sy)
            cubicTo(10.6f * sx, 31.6f * sy, 7.5f * sx, 28.5f * sy, 7.5f * sx, 24.6f * sy)
            lineTo(7.5f * sx, 17.6f * sy)
            cubicTo(7.5f * sx, 13.7f * sy, 10.6f * sx, 10.6f * sy, 14.5f * sx, 10.6f * sy)
            close()
        }
        drawPath(
            path = shell,
            brush = Brush.linearGradient(
                colors = listOf(Color(0xFFC4B5FD), Color(0xFF8B5CF6), Color(0xFF6D28D9)),
                start = Offset(6f * sx, 8f * sy),
                end = Offset(34f * sx, 36f * sy),
            ),
        )

        // Dark Violet visor
        drawRoundRect(
            brush = Brush.linearGradient(
                colors = listOf(Color(0xFF0E091B), Color(0xFF1C1433)),
                start = Offset(10f * sx, 14f * sy),
                end = Offset(30f * sx, 28f * sy),
            ),
            topLeft = Offset(10.4f * sx, 15.1f * sy),
            size = Size(19.2f * sx, 12.2f * sy),
            cornerRadius = CornerRadius(5.4f * sx, 5.4f * sy),
        )
        drawRoundRect(
            color = Color(0x4DDDD6FE),
            topLeft = Offset(10.4f * sx, 15.1f * sy),
            size = Size(19.2f * sx, 12.2f * sy),
            cornerRadius = CornerRadius(5.4f * sx, 5.4f * sy),
            style = Stroke(width = 0.9f * sx),
        )

        // Twin blinking eyes
        val eyeH = 5.2f * sy * eyeScaleY
        val eyeTop = 20.6f * sy - eyeH / 2f
        drawOval(
            color = eyeColor,
            topLeft = Offset(13.7f * sx, eyeTop),
            size = Size(4.2f * sx, eyeH),
        )
        drawOval(
            color = eyeColor,
            topLeft = Offset(22.1f * sx, eyeTop),
            size = Size(4.2f * sx, eyeH),
        )
        if (eyeScaleY > 0.5f) {
            drawCircle(Color.White, radius = 0.8f * sx, center = Offset(15.2f * sx, 19.6f * sy))
            drawCircle(Color.White, radius = 0.8f * sx, center = Offset(23.6f * sx, 19.6f * sy))
        }

        // Smile
        val smile = Path().apply {
            if (isThinking) {
                moveTo(17.8f * sx, 24.6f * sy)
                lineTo(22.2f * sx, 24.6f * sy)
            } else {
                moveTo(17.4f * sx, 24.2f * sy)
                cubicTo(18.2f * sx, 25.3f * sy, 21.8f * sx, 25.3f * sy, 22.6f * sx, 24.2f * sy)
            }
        }
        drawPath(
            path = smile,
            color = Color(0xFFA78BFA),
            style = Stroke(width = 1.4f * sx, cap = StrokeCap.Round),
        )
    }
}
