package com.example

import com.example.data.AppUpdateRepository
import com.example.data.ChannelStatsUtils
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ExampleUnitTest {
    @Test
    fun versionComparison_handlesSequentialZeroPaddedTags() {
        assertTrue(AppUpdateRepository.isNewerVersion("1.1.02", "1.1.01"))
        assertTrue(AppUpdateRepository.isNewerVersion("v1.1.03", "1.1.02"))
        assertTrue(AppUpdateRepository.isNewerVersion("v1.1.09", "1.1.02"))
        assertTrue(AppUpdateRepository.isNewerVersion("v1.2.0", "1.1.09"))
        assertFalse(AppUpdateRepository.isNewerVersion("1.1.01", "1.1.01"))
        assertFalse(AppUpdateRepository.isNewerVersion("1.1.02", "1.1.02"))
        assertFalse(AppUpdateRepository.isNewerVersion("v1.1.02", "1.1.2"))
        assertFalse(AppUpdateRepository.isNewerVersion("v1.1.02", "1.1.02-debug"))
        assertFalse(AppUpdateRepository.isNewerVersion("1.1.0", "1.1.01"))
        assertEquals(4, 2 + 2)
    }

    @Test
    fun channelStatsUtils_keyDerivationAndFormatting() {
        val k1 = ChannelStatsUtils.channelKey("HTTPS://Example.com/Live.m3u8", "T Sports")
        val k2 = ChannelStatsUtils.channelKey("https://example.com/live.m3u8", "Other Label")
        val fallbackKey = ChannelStatsUtils.channelKey("", "BBC News")

        assertEquals(k1, k2)
        assertTrue(ChannelStatsUtils.isValidChannelKey(k1))
        assertTrue(ChannelStatsUtils.isValidChannelKey(fallbackKey))
        assertFalse(ChannelStatsUtils.isValidChannelKey("bad_id"))

        assertEquals("0", ChannelStatsUtils.formatCompactCount(-3))
        assertEquals("42", ChannelStatsUtils.formatCompactCount(42))
        assertEquals("1.2K", ChannelStatsUtils.formatCompactCount(1_250))
        assertEquals("12K", ChannelStatsUtils.formatCompactCount(12_400))
        assertEquals("1.5M", ChannelStatsUtils.formatCompactCount(1_520_000))
    }
}
