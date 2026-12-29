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
    @ServerTimestamp val createdAt: Timestamp? = null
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

    suspend fun sendMessage(
        channel: Channel,
        userId: String,
        senderName: String,
        senderPhotoUrl: String?,
        rawText: String
    ): Result<Unit> {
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

        return try {
            firestore.collection("live_chat_rooms")
                .document(key)
                .collection("messages")
                .document(msgId)
                .set(payload.filterValues { it != null })
                .await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            runCatching { handleFirestoreError(e, OperationType.CREATE, path) }
            Result.failure(e)
        }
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
        const val MAX_TEXT_LENGTH = 300
        private const val MAX_SENDER_LENGTH = 60
        private const val MAX_CHANNEL_LENGTH = 160
        private const val MAX_PHOTO_URL_LENGTH = 500
    }
}
