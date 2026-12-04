package com.socialupload.pro.v5

import java.time.Instant

/** Native platform scheduling window used by this app's shared scheduler. */
object PublishingSchedule {
    const val MIN_LEAD_MILLIS: Long = 15L * 60L * 1000L
    const val MAX_AHEAD_MILLIS: Long = 75L * 24L * 60L * 60L * 1000L

    fun validationError(publishAtMillis: Long, nowMillis: Long = System.currentTimeMillis()): String? = when {
        publishAtMillis <= 0L -> "Choose a publish date and time."
        publishAtMillis < nowMillis + MIN_LEAD_MILLIS -> "Choose a time at least 15 minutes from now."
        publishAtMillis > nowMillis + MAX_AHEAD_MILLIS -> "Choose a time within the next 75 days."
        else -> null
    }

    fun youtubeIso(publishAtMillis: Long): String = Instant.ofEpochMilli(publishAtMillis).toString()
    fun unixSeconds(publishAtMillis: Long): String = (publishAtMillis / 1000L).toString()
}
