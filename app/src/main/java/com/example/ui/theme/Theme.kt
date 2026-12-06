package com.example.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

private val ADMxTVDarkColorScheme = darkColorScheme(
    primary = NeonViolet,
    onPrimary = Color.White,
    primaryContainer = Color(0xFF2E1E6B),
    onPrimaryContainer = Color(0xFFE9DDFF),
    secondary = ElectricCyan,
    onSecondary = Color(0xFF04101C),
    secondaryContainer = Color(0xFF0C2A4D),
    onSecondaryContainer = Color(0xFFB3F4FF),
    tertiary = LiveEmerald,
    onTertiary = Color(0xFF041A10),
    background = ObsidianBg,
    onBackground = TextPrimary,
    surface = ElevatedSlate,
    onSurface = TextPrimary,
    surfaceVariant = CardSlate,
    onSurfaceVariant = TextMuted,
    outline = CardBorder,
    error = BroadcastCrimson,
    onError = Color.White
)

@Composable
fun ADMxTVTheme(
    content: @Composable () -> Unit
) {
    MaterialTheme(
        colorScheme = ADMxTVDarkColorScheme,
        typography = ADMxTVTypography,
        content = content
    )
}
