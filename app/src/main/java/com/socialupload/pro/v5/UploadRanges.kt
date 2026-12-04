package com.socialupload.pro.v5

/** Google resumable response Range is inclusive. A missing Range means no bytes received. */
object UploadRanges {
    fun nextOffset(range: String?): Long {
        if (range == null) return 0L
        val m = Regex("bytes=0-([0-9]+)").matchEntire(range.trim()) ?: throw IllegalArgumentException("Invalid range")
        val last = m.groupValues[1].toLong()
        require(last < Long.MAX_VALUE)
        return last + 1L
    }
    fun chunkLength(offset: Long, total: Long): Int {
        require(offset >= 0 && total > offset)
        return minOf(8L * 1024 * 1024, total - offset).toInt()
    }
}
