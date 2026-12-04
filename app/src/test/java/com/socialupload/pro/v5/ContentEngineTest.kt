package com.socialupload.pro.v5

import org.junit.Assert.*
import org.junit.Test
import kotlin.random.Random

class ContentEngineTest {
    @Test fun batchUniqueAndValid() {
        for ((i, profile) in ContentEngine.profiles.withIndex()) for (event in profile.events) {
            val used = mutableSetOf<String>()
            repeat(100) {
                val item = ContentEngine.generate(i, event, "Vegas Nazmul", used, Random(it))
                assertTrue(item.title.length <= 100)
                assertTrue(item.title.contains("#Shorts"))
                assertTrue(item.description.contains("Vegas Nazmul"))
                assertTrue(item.facebook.contains("#Reels"))
            }
            assertEquals(100, used.size)
        }
    }
    @Test fun generalDoesNotInventEvents() {
        val result = ContentEngine.generate(0, "General", "", mutableSetOf(), Random(42))
        assertFalse((result.title + result.description + result.facebook).contains("crash", true))
        assertFalse((result.title + result.description + result.facebook).contains("jump", true))
    }
}
