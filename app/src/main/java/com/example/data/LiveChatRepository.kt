package com.example.data

import android.content.Context
import androidx.annotation.Keep
import com.example.model.Channel
import com.google.firebase.Timestamp
import com.google.firebase.firestore.DocumentId
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreException
import com.google.firebase.firestore.IgnoreExtraProperties
import com.google.firebase.firestore.Query
import com.google.firebase.firestore.ServerTimestamp
import com.google.firebase.firestore.snapshots
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.emitAll
import kotlinx.coroutines.flow.emptyFlow
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.tasks.await
import java.util.UUID

@Keep
@IgnoreExtraProperties
data class LiveChatMessage(
    @DocumentId val id: String = "",
    val userId: String = "",
    val senderName: String = "Viewer",
    val text: String = "",
    val channelName: String = "",
    val platform: String = "android",
    val senderPhotoUrl: String? = null,
    val replyToId: String? = null,
    val replyToName: String? = null,
    val replyToText: String? = null,
    val reactionUsers: Map<String, String> = emptyMap(),
    @ServerTimestamp val createdAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class LiveChatXpEntry(
    @DocumentId val id: String = "",
    val userId: String = "",
    val displayName: String = "Viewer",
    val photoUrl: String? = null,
    val xp: Long = 0L,
    val messageCount: Long = 0L,
    val platform: String = "android",
    @ServerTimestamp val updatedAt: Timestamp? = null
)

class LiveChatRepository(
    private val db: FirebaseFirestore?
) {
    constructor(context: Context) : this(
        db = resolveFirestoreInstance(context)
    )

    val isConfigured: Boolean
        get() = db != null

    fun observeMessages(channel: Channel): Flow<List<LiveChatMessage>> = flow {
        val firestore = db ?: return@flow emitAll(emptyFlow())
        val key = ChannelStatsUtils.channelKey(channel.streamUrl, channel.name)
        val path = "live_chat_rooms/$key/messages"
        emitAll(
            firestore.collection("live_chat_rooms")
                .document(key)
                .collection("messages")
                .orderBy("createdAt", Query.Direction.DESCENDING)
                .limit(MAX_FETCH_LIMIT)
                .snapshots()
                .map { snapshot ->
                    snapshot.documents
                        .mapNotNull { doc ->
                            doc.toObject(
                                LiveChatMessage::class.java,
                                DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                            )
                        }
                        .reversed()
                }
                .catch { error ->
                    val firestoreError = generateSequence(error) { it.cause }
                        .filterIsInstance<FirebaseFirestoreException>()
                        .firstOrNull()
                    if (firestoreError == null && error is CancellationException) throw error
                    val exceptionToLog = firestoreError ?: (error as? Exception)
                    if (exceptionToLog != null) {
                        runCatching {
                            handleFirestoreError(exceptionToLog, OperationType.LIST, path)
                        }
                    }
                    throw error
                }
        )
    }

    fun observeLeaderboard(channel: Channel): Flow<List<LiveChatXpEntry>> = flow {
        val firestore = db ?: return@flow emitAll(emptyFlow())
        val key = ChannelStatsUtils.channelKey(channel.streamUrl, channel.name)
        val path = "live_chat_rooms/$key/xp"
        emitAll(
            firestore.collection("live_chat_rooms")
                .document(key)
                .collection("xp")
                .orderBy("xp", Query.Direction.DESCENDING)
                .limit(MAX_LEADERBOARD_LIMIT)
                .snapshots()
                .map { snapshot ->
                    snapshot.documents.mapNotNull { doc ->
                        doc.toObject(
                            LiveChatXpEntry::class.java,
                            DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                        )
                    }
                }
                .catch { error ->
                    val firestoreError = generateSequence(error) { it.cause }
                        .filterIsInstance<FirebaseFirestoreException>()
                        .firstOrNull()
                    if (firestoreError == null && error is CancellationException) throw error
                    val exceptionToLog = firestoreError ?: (error as? Exception)
                    if (exceptionToLog != null) {
                        runCatching {
                            handleFirestoreError(exceptionToLog, OperationType.LIST, path)
                        }
                    }
                    throw error
                }
        )
    }

    suspend fun sendMessage(
        channel: Channel,
        userId: String,
        senderName: String,
        senderPhotoUrl: String?,
        rawText: String,
        replyTo: LiveChatMessage? = null
    ): Result<Int> {
        val firestore = db ?: return Result.failure(
            IllegalStateException("Live Chat requires Firebase Firestore configuration.")
        )
        val cleanUid = userId.trim()
        if (cleanUid.isEmpty()) {
            return Result.failure(IllegalStateException("Please sign in with Google to chat."))
        }
        val cleanText = rawText.trim().take(MAX_TEXT_LENGTH)
        if (cleanText.isEmpty()) {
            return Result.failure(IllegalArgumentException("Message cannot be empty."))
        }
        val cleanSender = senderName.trim().ifBlank { "Viewer" }.take(MAX_SENDER_LENGTH)
        val cleanChannel = channel.name.trim().ifBlank { "Live Channel" }.take(MAX_CHANNEL_LENGTH)
        val safePhoto = senderPhotoUrl?.trim()?.takeIf {
            it.startsWith("https://") && it.length <= MAX_PHOTO_URL_LENGTH
        }
        val key = ChannelStatsUtils.channelKey(channel.streamUrl, channel.name)
        val suffix = UUID.randomUUID().toString().replace("-", "").take(10)
        val msgId = "msg_${System.currentTimeMillis()}_$suffix"
        val path = "live_chat_rooms/$key/messages/$msgId"

        val payload = mutableMapOf<String, Any?>(
            "userId" to cleanUid,
            "senderName" to cleanSender,
            "text" to cleanText,
            "channelName" to cleanChannel,
            "platform" to "android",
            "createdAt" to FieldValue.serverTimestamp()
        )
        if (safePhoto != null) {
            payload["senderPhotoUrl"] = safePhoto
        }
        if (replyTo != null && replyTo.id.isNotBlank()) {
            val cleanReplyId = replyTo.id.trim().take(MAX_REPLY_ID_LENGTH)
            val cleanReplyName = replyTo.senderName.trim().ifBlank { "Viewer" }.take(MAX_SENDER_LENGTH)
            val cleanReplyText = replyTo.text.trim().take(MAX_REPLY_TEXT_LENGTH)
            if (cleanReplyId.isNotEmpty() && cleanReplyName.isNotEmpty() && cleanReplyText.isNotEmpty()) {
                payload["replyToId"] = cleanReplyId
                payload["replyToName"] = cleanReplyName
                payload["replyToText"] = cleanReplyText
            }
        }

        return try {
            firestore.collection("live_chat_rooms")
                .document(key)
                .collection("messages")
                .document(msgId)
                .set(payload.filterValues { it != null })
                .await()

            val xpDelta = computeXpDelta(cleanText)
            val xpAwarded = runCatching {
                awardXpForMessage(
                    firestore = firestore,
                    channelKey = key,
                    userId = cleanUid,
                    displayName = cleanSender,
                    photoUrl = safePhoto,
                    xpDelta = xpDelta
                )
            }.getOrDefault(0)
            Result.success(xpAwarded)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            runCatching { handleFirestoreError(e, OperationType.CREATE, path) }
            Result.failure(e)
        }
    }

    suspend fun toggleReaction(
        channel: Channel,
        messageId: String,
        userId: String,
        emoji: String
    ): Result<Unit> {
        val firestore = db ?: return Result.failure(
            IllegalStateException("Firebase Firestore is not configured.")
        )
        val cleanId = messageId.trim()
        val cleanUid = userId.trim()
        if (cleanUid.isEmpty()) {
            return Result.failure(IllegalStateException("Please sign in with Google to react."))
        }
        if (cleanId.isEmpty() || emoji !in ALLOWED_REACTIONS) {
            return Result.failure(IllegalArgumentException("Invalid reaction."))
        }
        val key = ChannelStatsUtils.channelKey(channel.streamUrl, channel.name)
        val path = "live_chat_rooms/$key/messages/$cleanId"
        val msgRef = firestore.collection("live_chat_rooms")
            .document(key)
            .collection("messages")
            .document(cleanId)

        return try {
            firestore.runTransaction { transaction ->
                val snap = transaction.get(msgRef)
                if (!snap.exists()) return@runTransaction
                val rawMap = snap.get("reactionUsers") as? Map<*, *>
                val nextMap = mutableMapOf<String, String>()
                rawMap?.forEach { (k, v) ->
                    val keyStr = k as? String
                    val valStr = v as? String
                    if (!keyStr.isNullOrBlank() && valStr in ALLOWED_REACTIONS) {
                        nextMap[keyStr] = valStr!!
                    }
                }
                if (nextMap[cleanUid] == emoji) {
                    nextMap.remove(cleanUid)
                } else {
                    if (!nextMap.containsKey(cleanUid) && nextMap.size >= MAX_REACTIONS_PER_MESSAGE) {
                        return@runTransaction
                    }
                    nextMap[cleanUid] = emoji
                }
                transaction.update(msgRef, mapOf("reactionUsers" to nextMap))
            }.await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            runCatching { handleFirestoreError(e, OperationType.UPDATE, path) }
            Result.failure(e)
        }
    }

    private suspend fun awardXpForMessage(
        firestore: FirebaseFirestore,
        channelKey: String,
        userId: String,
        displayName: String,
        photoUrl: String?,
        xpDelta: Int
    ): Int {
        val safeDelta = xpDelta.coerceIn(1, MAX_XP_PER_MESSAGE)
        val xpRef = firestore.collection("live_chat_rooms")
            .document(channelKey)
            .collection("xp")
            .document(userId)

        firestore.runTransaction { transaction ->
            val snap = transaction.get(xpRef)
            if (!snap.exists()) {
                val createPayload = mutableMapOf<String, Any>(
                    "userId" to userId,
                    "displayName" to displayName,
                    "xp" to safeDelta.toLong(),
                    "messageCount" to 1L,
                    "platform" to "android",
                    "updatedAt" to FieldValue.serverTimestamp()
                )
                if (photoUrl != null) {
                    createPayload["photoUrl"] = photoUrl
                }
                transaction.set(xpRef, createPayload)
            } else {
                val prevXp = snap.getLong("xp") ?: 0L
                val prevCount = snap.getLong("messageCount") ?: 0L
                val nextXp = (prevXp + safeDelta).coerceAtMost(MAX_TOTAL_XP)
                val nextCount = (prevCount + 1L).coerceAtMost(MAX_MESSAGE_COUNT)
                val updatePayload = mutableMapOf<String, Any>(
                    "userId" to userId,
                    "displayName" to displayName,
                    "xp" to nextXp,
                    "messageCount" to nextCount,
                    "platform" to "android",
                    "updatedAt" to FieldValue.serverTimestamp()
                )
                if (photoUrl != null) {
                    updatePayload["photoUrl"] = photoUrl
                }
                transaction.update(xpRef, updatePayload)
            }
        }.await()
        return safeDelta
    }

    suspend fun deleteMessage(channel: Channel, messageId: String): Result<Unit> {
        val firestore = db ?: return Result.failure(
            IllegalStateException("Firebase Firestore is not configured.")
        )
        val cleanId = messageId.trim()
        if (cleanId.isEmpty()) {
            return Result.failure(IllegalArgumentException("Invalid message ID."))
        }
        val key = ChannelStatsUtils.channelKey(channel.streamUrl, channel.name)
        val path = "live_chat_rooms/$key/messages/$cleanId"
        return try {
            firestore.collection("live_chat_rooms")
                .document(key)
                .collection("messages")
                .document(cleanId)
                .delete()
                .await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            runCatching { handleFirestoreError(e, OperationType.DELETE, path) }
            Result.failure(e)
        }
    }

    companion object {
        const val MAX_FETCH_LIMIT = 50L
        const val MAX_LEADERBOARD_LIMIT = 20L
        const val MAX_TEXT_LENGTH = 300
        const val BASE_XP_PER_MESSAGE = 5
        const val BONUS_XP_LONG_MESSAGE = 10
        const val MAX_XP_PER_MESSAGE = 15
        private const val MAX_TOTAL_XP = 1_000_000L
        private const val MAX_MESSAGE_COUNT = 100_000L
        private const val MAX_SENDER_LENGTH = 60
        private const val MAX_CHANNEL_LENGTH = 160
        private const val MAX_PHOTO_URL_LENGTH = 500
        private const val MAX_REPLY_ID_LENGTH = 100
        private const val MAX_REPLY_TEXT_LENGTH = 120
        private const val MAX_REACTIONS_PER_MESSAGE = 200

        val ALLOWED_REACTIONS = listOf("❤️", "😂", "🎉", "😲", "💯", "👍", "🔥", "👏")
        val QUICK_REACTIONS = listOf("❤️", "😂", "🎉", "😲", "💯")

        fun computeXpDelta(cleanText: String): Int =
            if (cleanText.length >= 25) BONUS_XP_LONG_MESSAGE else BASE_XP_PER_MESSAGE

        fun levelForXp(xp: Long): Int {
            val safe = xp.coerceAtLeast(0L)
            return kotlin.math.sqrt(safe / 10.0).toInt() + 1
        }
    }
}
