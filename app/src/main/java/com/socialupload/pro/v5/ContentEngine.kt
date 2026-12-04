package com.socialupload.pro.v5

import kotlin.random.Random

/** Pure offline metadata composer. Event labels are user assertions, not video analysis. */
data class Metadata(val title: String, val description: String, val facebook: String)

data class ContentProfile(val label: String, val subject: String, val tags: List<String>, val events: List<String>)

object ContentEngine {
    val profiles = listOf(
        ContentProfile("Offroad gaming", "offroad gameplay", listOf("Offroad", "OffroadGaming", "CarRacing", "DrivingGames", "MobileGaming", "GamingShorts", "OffroadDriving", "Gameplay"), listOf("General", "Jump", "Mud", "Obstacle", "Crash", "Landing")),
        ContentProfile("Car racing", "racing gameplay", listOf("CarRacing", "RacingGames", "MobileGaming", "DrivingGames", "GamingShorts", "Gameplay", "Racing", "CarGames"), listOf("General", "Overtake", "Finish", "Speed", "Crash", "Drift")),
        ContentProfile("Car stunts", "car stunt gameplay", listOf("CarStunts", "StuntDriving", "CarGames", "DrivingGames", "GamingShorts", "Gameplay", "MobileGaming", "RacingGames"), listOf("General", "Jump", "Landing", "Obstacle", "Crash", "Drift")),
        ContentProfile("Cartoon animation", "cartoon animation", listOf("Animation", "Cartoon", "AnimatedShorts", "CartoonAnimation", "AnimationShorts", "AnimatedVideo", "ShortAnimation", "DigitalAnimation"), listOf("General", "Funny moment", "Adventure", "Surprise"))
    )
    private val hooks = listOf("Watch this", "Check out this", "Don't miss this", "Take a look at this", "Ready for some", "Time for some", "Enjoy this", "Here's some", "Get into the action with", "A closer look at", "Today's pick:", "On screen today:", "Now playing:", "In the spotlight:", "One to watch:", "Next up:", "A quick dose of", "Another round of", "A little bit of", "Back with more")
    private val titleForms = listOf("{hook} {topic}", "{topic} | Watch the action", "{topic} | What do you think?", "{topic} | Your rating?", "{topic} | A quick clip", "{topic} | Worth a watch?", "{topic} | Your take?", "{topic} | Enjoy the moment", "{topic} | Clip of the day", "{topic} | Watch with me")
    private val emojis = listOf("", "🔥", "🎬", "⚡", "👀", "🙌")
    private val questions = listOf("What do you think of this clip?", "Rate this clip from 1 to 10!", "Which part caught your eye?", "Tell us what you think in the comments.", "Would you watch another clip like this?", "What would you like to see next?", "Share your thoughts below.", "Which moment was your favorite?", "Give this clip your own rating.", "Would you share this with a friend?")
    private val openings = listOf("Enjoy this", "Take a look at this", "Here is a short clip of", "Check out this", "Watch this", "A quick look at", "On screen today:", "Today's clip features", "This clip showcases", "Here's a glimpse of")
    private val follow = listOf("Subscribe for more videos like this.", "Subscribe for more clips.", "Follow the channel for more.", "More clips on the channel.", "Stay tuned for more videos.", "Explore the channel for more clips.")
    private fun topic(p: ContentProfile, event: String): String = if (event == "General" || event !in p.events) p.subject else when(event) {
        "Jump" -> "${p.subject} jump"; "Mud" -> "mud driving gameplay"; "Obstacle" -> "${p.subject} obstacle challenge"; "Crash" -> "${p.subject} crash"; "Landing" -> "${p.subject} landing"; "Overtake" -> "racing overtake"; "Finish" -> "racing finish"; "Speed" -> "high-speed racing gameplay"; "Drift" -> "drifting gameplay"; "Funny moment" -> "funny cartoon moment"; "Adventure" -> "cartoon adventure"; "Surprise" -> "cartoon surprise"; else -> p.subject
    }
    private fun tags(p: ContentProfile, event: String, random: Random): List<String> {
        val extra = mapOf("Jump" to "CarJump", "Mud" to "MudDriving", "Obstacle" to "ObstacleChallenge", "Crash" to "GameCrash", "Landing" to "CarLanding", "Overtake" to "Overtake", "Finish" to "RaceFinish", "Speed" to "Speed", "Drift" to "Drifting", "Funny moment" to "FunnyCartoon", "Adventure" to "CartoonAdventure", "Surprise" to "CartoonSurprise")
        return (listOfNotNull(extra[event]?.takeIf { event in p.events }) + p.tags.shuffled(random).take(4)).distinct()
    }
    fun normalize(title: String) = title.lowercase(java.util.Locale.ROOT).trim().replace(Regex("\\s+"), " ")
    fun generate(profile: Int, event: String, brand: String, used: MutableSet<String>, random: Random = Random.Default): Metadata {
        val p = profiles.getOrElse(profile) { profiles.first() }
        val topic = topic(p, event)
        val firstTag = if (profile == 3) "Animation" else "Gaming"
        val suffixes = listOf("#Shorts #$firstTag", "#Shorts #${p.tags.first()}", "#Shorts #$firstTag #${p.tags.first()}")
        // Random attempts, then an exhaustive traversal so collisions do not silently repeat.
        val candidates = titleForms.flatMap { form -> (if (form.contains("{hook}")) hooks else listOf("")).flatMap { hook -> emojis.flatMap { emoji -> suffixes.map { suffix ->
            val text = form.replace("{hook}", hook).replace("{topic}", topic).trim().replaceFirstChar { it.uppercase() }
            listOf(text, emoji, suffix).filter { it.isNotBlank() }.joinToString(" ")
        } } } }.distinct().filter { it.length <= 100 }.shuffled(random)
        val title = candidates.firstOrNull { normalize(it) !in used } ?: error("No unused title remains in this category. Choose another event or edit manually.")
        used.add(normalize(title))
        val ytTags = (listOf("Shorts", firstTag) + tags(p, event, random)).distinct().joinToString(" ") { "#$it" }
        val fbTags = (listOf("Reels", firstTag) + tags(p, event, random)).distinct().joinToString(" ") { "#$it" }
        val cleanBrand = brand.trim().replace(Regex("[\\r\\n]+"), " ").take(80)
        val yt = "${openings.random(random)} $topic.\n\n${questions.random(random)}\n${follow.random(random)}" + (if (cleanBrand.isBlank()) "" else "\n$cleanBrand") + "\n\n$ytTags"
        val fb = "${openings.random(random)} $topic! ${emojis.random(random)}\n\n${questions.random(random)}\nFollow for more clips.\n\n$fbTags"
        return Metadata(title, yt, fb)
    }
}
