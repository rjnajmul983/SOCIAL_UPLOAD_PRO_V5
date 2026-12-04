package com.socialupload.pro.v5

import org.junit.Assert.*
import org.junit.Test
import java.time.Instant

class PublishingScheduleTest {
    @Test fun acceptsPlatformWindow() {
        val now = 1_800_000_000_000L
        assertNull(PublishingSchedule.validationError(now + PublishingSchedule.MIN_LEAD_MILLIS, now))
        assertNull(PublishingSchedule.validationError(now + 30L * 24 * 60 * 60 * 1000, now))
    }

    @Test fun rejectsTooSoonAndTooFar() {
        val now = 1_800_000_000_000L
        assertNotNull(PublishingSchedule.validationError(now + 14L * 60 * 1000, now))
        assertNotNull(PublishingSchedule.validationError(now + PublishingSchedule.MAX_AHEAD_MILLIS + 1, now))
    }

    @Test fun youtubeTimeIsIso8601AndFacebookTimeIsUnixSeconds() {
        val time = 1_800_000_600_000L
        assertEquals(Instant.ofEpochMilli(time).toString(), PublishingSchedule.youtubeIso(time))
        assertEquals("1800000600", PublishingSchedule.unixSeconds(time))
    }
}
