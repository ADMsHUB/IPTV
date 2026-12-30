package com.example.ui.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Celebration
import androidx.compose.material.icons.filled.EmojiEmotions
import androidx.compose.material.icons.filled.Lightbulb
import androidx.compose.material.icons.filled.Pets
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.SportsSoccer
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.filled.ThumbUp
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.LiveChatRepository
import com.example.ui.theme.ElectricCyan
import com.example.ui.theme.TextMuted
import kotlinx.coroutines.launch
import kotlin.math.roundToInt
import kotlin.math.sin

internal data class EmojiEntry(
    val emoji: String,
    val name: String,
    val category: String
)

internal data class EmojiCategory(
    val id: String,
    val label: String,
    val icon: ImageVector
)

internal data class FloatingEmojiBurst(
    val id: Long,
    val emoji: String,
    val driftSeed: Float
)

internal val LIVE_CHAT_EMOJI_CATEGORIES = listOf(
    EmojiCategory("featured", "Featured", Icons.Default.Star),
    EmojiCategory("smileys", "Smileys", Icons.Default.EmojiEmotions),
    EmojiCategory("reactions", "Reactions", Icons.Default.ThumbUp),
    EmojiCategory("sports", "Sports", Icons.Default.SportsSoccer),
    EmojiCategory("party", "Party", Icons.Default.Celebration),
    EmojiCategory("animals", "Animals", Icons.Default.Pets),
    EmojiCategory("objects", "Objects", Icons.Default.Lightbulb)
)

internal val LIVE_CHAT_EMOJI_CATALOG = listOf(
    // Featured
    EmojiEntry("❤️", "red heart love", "featured"),
    EmojiEntry("😂", "laughing tears joy funny", "featured"),
    EmojiEntry("🎉", "party popper celebration", "featured"),
    EmojiEntry("😲", "astonished wow surprised", "featured"),
    EmojiEntry("💯", "hundred perfect 100", "featured"),
    EmojiEntry("🔥", "fire lit hot", "featured"),
    EmojiEntry("👍", "thumbs up like ok", "featured"),
    EmojiEntry("👏", "clap applause bravo", "featured"),
    EmojiEntry("🙌", "raised hands yay", "featured"),
    EmojiEntry("😍", "heart eyes love", "featured"),
    EmojiEntry("🤩", "star struck amazing", "featured"),
    EmojiEntry("😭", "crying sobbing sad", "featured"),
    EmojiEntry("🤣", "rofl laughing hard", "featured"),
    EmojiEntry("🙏", "pray please thanks", "featured"),
    EmojiEntry("👑", "crown king queen top", "featured"),
    EmojiEntry("🚀", "rocket launch hype", "featured"),
    // Smileys
    EmojiEntry("😀", "grinning smile happy", "smileys"),
    EmojiEntry("😄", "happy smile eyes", "smileys"),
    EmojiEntry("😁", "beaming grin", "smileys"),
    EmojiEntry("😊", "blush warm smile", "smileys"),
    EmojiEntry("😉", "wink playful", "smileys"),
    EmojiEntry("😎", "sunglasses cool", "smileys"),
    EmojiEntry("🥳", "party face birthday", "smileys"),
    EmojiEntry("😜", "tongue wink silly", "smileys"),
    EmojiEntry("🤔", "thinking hmm", "smileys"),
    EmojiEntry("😴", "sleeping zzz tired", "smileys"),
    EmojiEntry("😱", "screaming shocked", "smileys"),
    EmojiEntry("🥺", "pleading puppy eyes", "smileys"),
    EmojiEntry("😇", "halo angel innocent", "smileys"),
    EmojiEntry("🤯", "mind blown exploding", "smileys"),
    EmojiEntry("😤", "triumph steam", "smileys"),
    EmojiEntry("😬", "grimace awkward", "smileys"),
    // Reactions
    EmojiEntry("👎", "thumbs down dislike", "reactions"),
    EmojiEntry("👌", "ok hand nice", "reactions"),
    EmojiEntry("✌️", "victory peace", "reactions"),
    EmojiEntry("🤝", "handshake deal", "reactions"),
    EmojiEntry("💪", "muscle strong flex", "reactions"),
    EmojiEntry("🫶", "heart hands love", "reactions"),
    EmojiEntry("👋", "wave hello hi bye", "reactions"),
    EmojiEntry("🫡", "salute respect", "reactions"),
    EmojiEntry("💖", "sparkling heart", "reactions"),
    EmojiEntry("💙", "blue heart", "reactions"),
    EmojiEntry("💚", "green heart", "reactions"),
    EmojiEntry("💛", "yellow heart", "reactions"),
    EmojiEntry("💜", "purple heart", "reactions"),
    EmojiEntry("🖤", "black heart", "reactions"),
    EmojiEntry("⚡", "lightning energy zap", "reactions"),
    EmojiEntry("✨", "sparkles shine", "reactions"),
    // Sports
    EmojiEntry("⚽", "football soccer goal", "sports"),
    EmojiEntry("🏏", "cricket bat ball six", "sports"),
    EmojiEntry("🏀", "basketball dunk", "sports"),
    EmojiEntry("🏆", "trophy winner champion", "sports"),
    EmojiEntry("🥇", "gold medal first", "sports"),
    EmojiEntry("🥈", "silver medal second", "sports"),
    EmojiEntry("🥉", "bronze medal third", "sports"),
    EmojiEntry("🎯", "target bullseye", "sports"),
    EmojiEntry("🥊", "boxing fight", "sports"),
    EmojiEntry("🎮", "gaming controller", "sports"),
    EmojiEntry("🎾", "tennis ball", "sports"),
    EmojiEntry("🏐", "volleyball", "sports"),
    // Party
    EmojiEntry("🎊", "confetti ball", "party"),
    EmojiEntry("🎂", "birthday cake", "party"),
    EmojiEntry("🎁", "gift present", "party"),
    EmojiEntry("🎈", "balloon", "party"),
    EmojiEntry("🎶", "music notes song", "party"),
    EmojiEntry("🎵", "music note", "party"),
    EmojiEntry("🎤", "microphone sing", "party"),
    EmojiEntry("📺", "television tv live", "party"),
    EmojiEntry("🎬", "clapper movie", "party"),
    EmojiEntry("🍿", "popcorn watch", "party"),
    EmojiEntry("🌟", "glowing star", "party"),
    EmojiEntry("💥", "boom explosion", "party"),
    // Animals
    EmojiEntry("🐯", "tiger roar", "animals"),
    EmojiEntry("🦁", "lion king", "animals"),
    EmojiEntry("🐶", "dog puppy", "animals"),
    EmojiEntry("🐱", "cat kitty", "animals"),
    EmojiEntry("🐼", "panda cute", "animals"),
    EmojiEntry("🦅", "eagle fly", "animals"),
    EmojiEntry("🐐", "goat greatest", "animals"),
    EmojiEntry("🐸", "frog", "animals"),
    EmojiEntry("🦊", "fox", "animals"),
    EmojiEntry("🐧", "penguin", "animals"),
    // Objects
    EmojiEntry("💡", "bulb idea", "objects"),
    EmojiEntry("💎", "gem diamond", "objects"),
    EmojiEntry("🔔", "bell notify", "objects"),
    EmojiEntry("📌", "pin", "objects"),
    EmojiEntry("🎧", "headphones audio", "objects"),
    EmojiEntry("📱", "phone mobile", "objects"),
    EmojiEntry("☕", "coffee tea", "objects"),
    EmojiEntry("🍕", "pizza food", "objects"),
    EmojiEntry("🌙", "moon night", "objects"),
    EmojiEntry("🌈", "rainbow", "objects"),
    EmojiEntry("🇧🇩", "bangladesh flag bd", "objects"),
    EmojiEntry("🇮🇳", "india flag", "objects")
)

@Composable
internal fun LiveChatEmojiPickerPanel(
    selectedCategory: String,
    searchQuery: String,
    onCategorySelected: (String) -> Unit,
    onSearchChange: (String) -> Unit,
    onEmojiSelected: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val filtered = remember(selectedCategory, searchQuery) {
        val q = searchQuery.trim().lowercase()
        if (q.isNotEmpty()) {
            LIVE_CHAT_EMOJI_CATALOG.filter {
                it.name.contains(q) || it.emoji.contains(q)
            }
        } else {
            LIVE_CHAT_EMOJI_CATALOG.filter { it.category == selectedCategory }
        }
    }

    Surface(
        color = Color(0xCC0B1224),
        shape = RoundedCornerShape(topStart = 14.dp, topEnd = 14.dp),
        border = BorderStroke(1.dp, Color.White.copy(alpha = 0.14f)),
        modifier = modifier
            .fillMaxWidth()
            .testTag("live_chat_emoji_picker")
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 8.dp, vertical = 6.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            OutlinedTextField(
                value = searchQuery,
                onValueChange = { onSearchChange(it.take(40)) },
                placeholder = {
                    Text(
                        text = "Search emotes...",
                        style = MaterialTheme.typography.labelSmall,
                        color = TextMuted
                    )
                },
                leadingIcon = {
                    Icon(
                        imageVector = Icons.Default.Search,
                        contentDescription = null,
                        tint = TextMuted,
                        modifier = Modifier.size(16.dp)
                    )
                },
                singleLine = true,
                shape = RoundedCornerShape(10.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedTextColor = Color.White,
                    unfocusedTextColor = Color.White,
                    focusedContainerColor = Color(0x66000000),
                    unfocusedContainerColor = Color(0x4D000000),
                    focusedBorderColor = ElectricCyan.copy(alpha = 0.7f),
                    unfocusedBorderColor = Color.White.copy(alpha = 0.16f),
                    cursorColor = ElectricCyan
                ),
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 48.dp)
                    .testTag("live_chat_emoji_search")
            )

            LazyRow(
                horizontalArrangement = Arrangement.spacedBy(2.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                items(LIVE_CHAT_EMOJI_CATEGORIES, key = { it.id }) { cat ->
                    val isSelected = searchQuery.isBlank() && selectedCategory == cat.id
                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier
                            .minimumInteractiveComponentSize()
                            .size(40.dp)
                            .background(
                                color = if (isSelected) ElectricCyan.copy(alpha = 0.22f) else Color.Transparent,
                                shape = RoundedCornerShape(10.dp)
                            )
                            .clickable { onCategorySelected(cat.id) }
                            .testTag("live_chat_emoji_tab_${cat.id}")
                    ) {
                        Icon(
                            imageVector = cat.icon,
                            contentDescription = cat.label,
                            tint = if (isSelected) ElectricCyan else Color.White.copy(alpha = 0.65f),
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }
            }

            if (filtered.isEmpty()) {
                Box(
                    contentAlignment = Alignment.Center,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(104.dp)
                ) {
                    Text(
                        text = "No matching emotes",
                        style = MaterialTheme.typography.labelSmall,
                        color = TextMuted
                    )
                }
            } else {
                LazyVerticalGrid(
                    columns = GridCells.Adaptive(minSize = 44.dp),
                    contentPadding = PaddingValues(vertical = 2.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(132.dp)
                ) {
                    items(filtered, key = { "${it.category}_${it.emoji}" }) { item ->
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier
                                .minimumInteractiveComponentSize()
                                .height(44.dp)
                                .clickable { onEmojiSelected(item.emoji) }
                                .testTag("live_chat_emoji_item_${item.name.substringBefore(' ')}")
                        ) {
                            Text(
                                text = item.emoji,
                                fontSize = 22.sp
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
internal fun LiveChatQuickReactMenu(
    onReact: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        color = Color(0xCC111827),
        shape = RoundedCornerShape(999.dp),
        border = BorderStroke(1.dp, Color.White.copy(alpha = 0.2f)),
        shadowElevation = 6.dp,
        modifier = modifier.testTag("live_chat_quick_react_menu")
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier.padding(vertical = 4.dp, horizontal = 2.dp)
        ) {
            LiveChatRepository.QUICK_REACTIONS.forEach { emoji ->
                Box(
                    contentAlignment = Alignment.Center,
                    modifier = Modifier
                        .minimumInteractiveComponentSize()
                        .size(40.dp)
                        .clickable { onReact(emoji) }
                ) {
                    Text(
                        text = emoji,
                        fontSize = 22.sp
                    )
                }
            }
        }
    }
}

@Composable
internal fun LiveChatFloatingBurstLayer(
    bursts: List<FloatingEmojiBurst>,
    onBurstComplete: (Long) -> Unit,
    modifier: Modifier = Modifier
) {
    Box(modifier = modifier.fillMaxSize()) {
        bursts.forEach { burst ->
            FloatingEmojiParticle(
                burst = burst,
                onComplete = { onBurstComplete(burst.id) },
                modifier = Modifier
                    .align(Alignment.BottomEnd)
                    .padding(end = 18.dp, bottom = 68.dp)
            )
        }
    }
}

@Composable
private fun FloatingEmojiParticle(
    burst: FloatingEmojiBurst,
    onComplete: () -> Unit,
    modifier: Modifier = Modifier
) {
    val progress = remember(burst.id) { Animatable(0f) }
    val scale = remember(burst.id) { Animatable(0.45f) }

    LaunchedEffect(burst.id) {
        launch {
            scale.animateTo(1.25f, animationSpec = tween(220))
            scale.animateTo(0.95f, animationSpec = tween(1180))
        }
        progress.animateTo(
            targetValue = 1f,
            animationSpec = tween(durationMillis = 1500, easing = LinearOutSlowInEasing)
        )
        onComplete()
    }

    val yOffset = -(progress.value * 240f)
    val xOffset = (sin(progress.value * Math.PI * 2.0 + burst.driftSeed) * 18f).toFloat()
    val alpha = when {
        progress.value < 0.12f -> progress.value / 0.12f
        progress.value > 0.72f -> (1f - progress.value) / 0.28f
        else -> 1f
    }.coerceIn(0f, 1f)

    Text(
        text = burst.emoji,
        fontSize = 28.sp,
        fontWeight = FontWeight.Normal,
        modifier = modifier
            .offset { IntOffset(xOffset.roundToInt(), yOffset.roundToInt()) }
            .scale(scale.value)
            .alpha(alpha)
    )
}
