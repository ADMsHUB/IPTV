package com.example

import com.example.data.XmltvRepository
import com.example.model.Channel
import java.io.ByteArrayInputStream
import java.nio.charset.StandardCharsets
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class XmltvRepositoryTest {

    @Test
    fun parseXmltvTimestampMs_handlesStandardXmltvWithOffsets() {
        val msUtc = XmltvRepository.parseXmltvTimestampMs("20261209120000 +0000")
        val msPlus6 = XmltvRepository.parseXmltvTimestampMs("20261209180000 +0600")
        assertNotNull(msUtc)
        assertNotNull(msPlus6)
        assertEquals(msUtc, msPlus6)
    }

    @Test
    fun normalizeChannelMatchName_stripsBroadcastSuffixes() {
        assertEquals(
            XmltvRepository.normalizeChannelMatchName("T Sports HD"),
            XmltvRepository.normalizeChannelMatchName("T-Sports (BD)")
        )
        assertEquals(
            XmltvRepository.normalizeChannelMatchName("Star Sports 1 FHD"),
            XmltvRepository.normalizeChannelMatchName("Star Sports 1")
        )
    }

    @Test
    fun parseXmltvStream_matchesByTvgIdAndDisplayNameAndPrunesWindow() {
        val tBase = XmltvRepository.parseXmltvTimestampMs("20261209180000 +0000")!!
        val xml = """
            <?xml version="1.0" encoding="UTF-8"?>
            <tv>
              <channel id="tsports.bd">
                <display-name>T Sports HD</display-name>
              </channel>
              <channel id="sonyten1.in">
                <display-name>Sony Ten 1</display-name>
              </channel>
              <programme start="20261209170000 +0000" stop="20261209190000 +0000" channel="tsports.bd">
                <title>Bangladesh vs India Live</title>
                <desc>ODI Match</desc>
                <category>Sports</category>
              </programme>
              <programme start="20261209190000 +0000" stop="20261209200000 +0000" channel="sonyten1.in">
                <title>UEFA Champions League Highlights</title>
              </programme>
              <programme start="20261201100000 +0000" stop="20261201110000 +0000" channel="tsports.bd">
                <title>Old Expired Show</title>
              </programme>
            </tv>
        """.trimIndent()

        val catalog = listOf(
            Channel(
                id = "c1",
                name = "T Sports",
                logoUrl = "",
                streamUrl = "https://example.com/tsports.m3u8",
                group = "Sports",
                isLive = true,
                isMovie = false,
                tvgId = "tsports.bd"
            ),
            Channel(
                id = "c2",
                name = "Sony Ten 1 HD",
                logoUrl = "",
                streamUrl = "https://example.com/sonyten1.m3u8",
                group = "Sports",
                isLive = true,
                isMovie = false
            )
        )

        val repo = XmltvRepository()
        val parsed = repo.parseXmltvStream(
            inputStream = ByteArrayInputStream(xml.toByteArray(StandardCharsets.UTF_8)),
            catalog = catalog,
            windowStartMs = tBase - 2 * 3600_000L,
            windowEndMs = tBase + 24 * 3600_000L
        )

        val tsProgs = parsed["https://example.com/tsports.m3u8"].orEmpty()
        assertEquals(1, tsProgs.size)
        assertEquals("Bangladesh vs India Live", tsProgs.first().title)
        assertEquals("Sports", tsProgs.first().category)

        val sonyProgs = parsed["https://example.com/sonyten1.m3u8"].orEmpty()
        assertEquals(1, sonyProgs.size)
        assertTrue(sonyProgs.first().title.contains("UEFA"))
    }
}
