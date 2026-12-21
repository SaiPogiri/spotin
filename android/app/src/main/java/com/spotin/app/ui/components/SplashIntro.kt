package com.spotin.app.ui.components

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioTrack
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.math.PI
import kotlin.math.exp
import kotlin.math.sin

object SpotinSplashState {
    @Volatile
    var hasPlayedInProcess: Boolean = false
}

/**
 * Plays a crisp, synthesized ~90ms water-drop chime only when the device ringer is normal.
 * Uses zero external audio files and releases AudioTrack immediately after playback.
 */
private fun playWaterDropChime(context: Context) {
    val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return
    if (audioManager.ringerMode != AudioManager.RINGER_MODE_NORMAL) return

    Thread {
        var track: AudioTrack? = null
        try {
            val sampleRate = 22050
            val durationSec = 0.095
            val numSamples = (sampleRate * durationSec).toInt()
            val pcm = ShortArray(numSamples)
            var phase = 0.0

            for (i in 0 until numSamples) {
                val t = i.toDouble() / sampleRate
                val progress = i.toDouble() / numSamples
                // Soft upward pitch glide like a gentle water droplet
                val freq = if (progress < 0.45) {
                    520.0 + (600.0 * (progress / 0.45))
                } else {
                    1120.0 - (360.0 * ((progress - 0.45) / 0.55))
                }
                phase += 2.0 * PI * freq / sampleRate
                val attack = (t / 0.012).coerceAtMost(1.0)
                val decay = exp(-t * 28.0)
                val sample = sin(phase) * attack * decay * 0.32
                pcm[i] = (sample * Short.MAX_VALUE).toInt().toShort()
            }

            val bufferBytes = pcm.size * 2
            track = AudioTrack.Builder()
                .setAudioAttributes(
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ASSISTANCE_SONIFICATION)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build(),
                )
                .setAudioFormat(
                    AudioFormat.Builder()
                        .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                        .setSampleRate(sampleRate)
                        .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                        .build(),
                )
                .setBufferSizeInBytes(bufferBytes)
                .setTransferMode(AudioTrack.MODE_STATIC)
                .build()

            track.write(pcm, 0, pcm.size)
            track.play()
            Thread.sleep(150L)
        } catch (_: Throwable) {
            // Silently ignore if audio subsystem is unavailable
        } finally {
            try {
                track?.stop()
                track?.release()
            } catch (_: Throwable) {
            }
        }
    }.start()
}

@Composable
fun SplashIntro(
    onFinished: () -> Unit,
) {
    val context = LocalContext.current
    val haptic = LocalHapticFeedback.current

    val overlayAlpha = remember { Animatable(1f) }
    val spotOffsetX = remember { Animatable(-20f) }
    val spotAlpha = remember { Animatable(0f) }
    val spotScale = remember { Animatable(0.94f) }

    val inOffsetY = remember { Animatable(-56f) }
    val inAlpha = remember { Animatable(0f) }

    val glowScale = remember { Animatable(0.88f) }
    val glowAlpha = remember { Animatable(0.28f) }

    val pinScale = remember { Animatable(1f) }

    LaunchedEffect(Unit) {
        launch {
            spotOffsetX.animateTo(0f, tween(300, easing = FastOutSlowInEasing))
        }
        launch {
            spotAlpha.animateTo(1f, tween(240, easing = FastOutSlowInEasing))
        }
        launch {
            spotScale.animateTo(1f, tween(300, easing = FastOutSlowInEasing))
        }
        launch {
            delay(40L)
            inAlpha.animateTo(1f, tween(140))
        }
        launch {
            delay(40L)
            inOffsetY.animateTo(
                targetValue = 0f,
                animationSpec = spring(
                    dampingRatio = Spring.DampingRatioMediumBouncy,
                    stiffness = Spring.StiffnessMediumLow,
                ),
            )
        }

        // Exact impact moment as "in" lands flush next to "Spot"
        delay(320L)
        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
        playWaterDropChime(context)

        launch {
            glowScale.animateTo(1.32f, tween(260, easing = FastOutSlowInEasing))
        }
        launch {
            glowAlpha.animateTo(0.72f, tween(120))
            glowAlpha.animateTo(0.22f, tween(240))
        }
        launch {
            pinScale.animateTo(1.08f, tween(110, easing = FastOutSlowInEasing))
            pinScale.animateTo(1f, spring(dampingRatio = Spring.DampingRatioMediumBouncy))
        }

        // Cross-fade away smoothly (~1040ms total runtime)
        delay(440L)
        overlayAlpha.animateTo(0f, tween(280, easing = FastOutSlowInEasing))
        SpotinSplashState.hasPlayedInProcess = true
        onFinished()
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .alpha(overlayAlpha.value)
            .background(Color.Black),
        contentAlignment = Alignment.Center,
    ) {
        // Soft radial violet glow pulse on bounce impact
        Box(
            modifier = Modifier
                .size(260.dp)
                .scale(glowScale.value)
                .alpha(glowAlpha.value)
                .background(
                    brush = Brush.radialGradient(
                        colors = listOf(
                            Color(0xFF8B5CF6),
                            Color(0x406D28D9),
                            Color.Transparent,
                        ),
                    ),
                    shape = CircleShape,
                ),
        )

        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Box(modifier = Modifier.scale(pinScale.value)) {
                SpotinLogoMark(size = 48.dp)
            }

            Row(verticalAlignment = Alignment.Bottom) {
                Text(
                    text = "Spot",
                    color = Color(0xFFF8F7FF),
                    fontSize = 36.sp,
                    fontWeight = FontWeight.Bold,
                    letterSpacing = (-0.8).sp,
                    modifier = Modifier
                        .offset(x = spotOffsetX.value.dp)
                        .alpha(spotAlpha.value)
                        .scale(spotScale.value),
                )
                Text(
                    text = "in",
                    color = Color(0xFFA78BFA),
                    fontSize = 36.sp,
                    fontWeight = FontWeight.Bold,
                    letterSpacing = (-0.8).sp,
                    modifier = Modifier
                        .offset(y = inOffsetY.value.dp)
                        .alpha(inAlpha.value),
                )
            }
        }
    }
}
