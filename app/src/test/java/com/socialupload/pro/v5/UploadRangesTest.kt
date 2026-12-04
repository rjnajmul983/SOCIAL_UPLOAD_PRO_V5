package com.socialupload.pro.v5

import org.junit.Assert.assertEquals
import org.junit.Test

class UploadRangesTest {
    @Test fun emptyRange() { assertEquals(0L, UploadRanges.nextOffset(null)) }
    @Test fun inclusiveRange() { assertEquals(8388608L, UploadRanges.nextOffset("bytes=0-8388607")) }
    @Test(expected = IllegalArgumentException::class) fun rejectsMalformedRange() { UploadRanges.nextOffset("bytes=20-50") }
    @Test fun fullChunk() { assertEquals(8388608, UploadRanges.chunkLength(0, 10000000)) }
    @Test fun finalChunk() { assertEquals(7, UploadRanges.chunkLength(10, 17)) }
}
