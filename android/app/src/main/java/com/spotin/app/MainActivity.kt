package com.spotin.app

import android.graphics.Color
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import com.spotin.app.ui.SpotinApp
import com.spotin.app.ui.components.SplashIntro
import com.spotin.app.ui.components.SpotinSplashState
import com.spotin.app.ui.theme.SpotinTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
        )
        super.onCreate(savedInstanceState)
        setContent {
            SpotinTheme {
                var showSplash by remember { mutableStateOf(!SpotinSplashState.hasPlayedInProcess) }
                Box(modifier = Modifier.fillMaxSize()) {
                    SpotinApp()
                    if (showSplash) {
                        SplashIntro(onFinished = { showSplash = false })
                    }
                }
            }
        }
    }
}
