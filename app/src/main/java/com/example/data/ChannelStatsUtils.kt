package com.example.data

import java.security.MessageDigest

object ChannelStatsUtils {
    private const val KEY_PREFIX = "ch_"

    fun channelKey(streamUrl: String, channelName: String): String {
        val normalized = streamUrl.trim().lowercase().ifBlank {
            "name:${channelName.trim().lowercase()}"
        }
        val digest = MessageDigest.getInstance("SHA-256")
            .digest(normalized.toByteArray(Charsets.UTF_8))
        val hex = digest.joinToString("") { "%02x".format(it) }.take(32)
        return "$KEY_PREFIX$hex"
    }

    fun isValidChannelKey(key: String): Boolean {
        return key.length == 35 && key.matches(Regex("^ch_[a-f0-9]{32}$"))
    }

    fun formatCompactCount(count: Long): String {
        val safe = count.coerceAtLeast(0L)
        return when {
            safe >= 1_000_000L -> {
                val whole = safe / 1_000_000L
                val tenths = (safe % 1_000_000L) / 100_000L
                if (tenths == 0L || whole >= 10L) "${whole}M" else "$whole.${tenths}M"
            }
            safe >= 1_000L -> {
                val whole = safe / 1_000L
                val tenths = (safe % 1_000L) / 100L
                if (tenths == 0L || whole >= 10L) "${whole}K" else "$whole.${tenths}K"
            }
            else -> safe.toString()
        }
    }
}
