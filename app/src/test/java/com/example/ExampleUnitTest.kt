package com.example

import com.example.data.AppUpdateRepository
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
}
