package com.example.data

import android.content.Context
import androidx.annotation.Keep
import com.example.R
import com.example.model.Channel
import com.google.firebase.FirebaseApp
import com.google.firebase.Timestamp
import com.google.firebase.firestore.DocumentId
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreException
import com.google.firebase.firestore.IgnoreExtraProperties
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

@Keep
@IgnoreExtraProperties
data class ChannelViewerStats(
    @DocumentId val id: String = "",
    val channelName: String = "",
    val group: String = "General",
    val mediaType: String = "live",
    val activeViewers: Long = 0L,
    val totalViews: Long = 0L,
    val peakViewers: Long = 0L,
    val androidViewers: Long = 0L,
    val webViewers: Long = 0L,
    val desktopViewers: Long = 0L,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

class ChannelStatsRepository(
    private val db: FirebaseFirestore?
) {
    constructor(context: Context) : this(
        db = if (FirebaseApp.getApps(context.applicationContext).isNotEmpty()) {
            FirebaseFirestore.getInstance(
                context.applicationContext.getString(R.string.firestore_database_id)
            )
        } else {
            null
        }
    )

    val isConfigured: Boolean
        get() = db != null

    fun observeChannelStats(channel: Channel): Flow<ChannelViewerStats?> = flow {
        val firestore = db ?: return@flow emitAll(emptyFlow())
        val key = ChannelStatsUtils.channelKey(channel.streamUrl, channel.name)
        val path = "channel_stats/$key"
        emitAll(
            firestore.collection("channel_stats").document(key)
                .snapshots()
                .map { snapshot ->
                    if (!snapshot.exists()) {
                        null
                    } else {
                        snapshot.toObject(
                            ChannelViewerStats::class.java,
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
                            handleFirestoreError(exceptionToLog, OperationType.GET, path)
                        }
                    }
                    throw error
                }
        )
    }

    suspend fun enterChannelSession(channel: Channel): Result<String> {
        val firestore = db ?: return Result.failure(
            IllegalStateException("Firebase Firestore is not configured in this build.")
        )
        val key = ChannelStatsUtils.channelKey(channel.streamUrl, channel.name)
        val path = "channel_stats/$key"
        return try {
            val cleanName = channel.name.trim().ifBlank { "Live Stream" }.take(160)
            val cleanGroup = channel.group.trim().ifBlank { "General" }.take(80)
            val mediaType = if (channel.isMovie) "movie" else "live"
            val docRef = firestore.collection("channel_stats").document(key)

            firestore.runTransaction { tx ->
                val snap = tx.get(docRef)
                if (!snap.exists()) {
                    tx.set(
                        docRef,
                        mapOf(
                            "channelName" to cleanName,
                            "group" to cleanGroup,
                            "mediaType" to mediaType,
                            "activeViewers" to 1L,
                            "totalViews" to 1L,
                            "peakViewers" to 1L,
                            "androidViewers" to 1L,
                            "webViewers" to 0L,
                            "desktopViewers" to 0L,
                            "updatedAt" to FieldValue.serverTimestamp()
                        )
                    )
                } else {
                    val currActive = (snap.getLong("activeViewers") ?: 0L).coerceAtLeast(0L)
                    val currTotal = (snap.getLong("totalViews") ?: 0L).coerceAtLeast(0L)
                    val currPeak = (snap.getLong("peakViewers") ?: 0L).coerceAtLeast(currActive)
                    val currAndroid = (snap.getLong("androidViewers") ?: 0L).coerceAtLeast(0L)

                    val nextActive = currActive + 1L
                    val nextTotal = currTotal + 1L
                    val nextPeak = maxOf(currPeak, nextActive)
                    val nextAndroid = currAndroid + 1L

                    tx.update(
                        docRef,
                        mapOf(
                            "activeViewers" to nextActive,
                            "totalViews" to nextTotal,
                            "peakViewers" to nextPeak,
                            "androidViewers" to nextAndroid,
                            "updatedAt" to FieldValue.serverTimestamp()
                        )
                    )
                }
                null
            }.await()

            Result.success(key)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            runCatching {
                handleFirestoreError(e, OperationType.WRITE, path)
            }
            Result.failure(e)
        }
    }

    suspend fun leaveChannelSession(channelKey: String): Result<Unit> {
        val firestore = db ?: return Result.success(Unit)
        if (!ChannelStatsUtils.isValidChannelKey(channelKey)) {
            return Result.success(Unit)
        }
        val path = "channel_stats/$channelKey"
        return try {
            val docRef = firestore.collection("channel_stats").document(channelKey)
            firestore.runTransaction { tx ->
                val snap = tx.get(docRef)
                if (!snap.exists()) {
                    return@runTransaction null
                }
                val currActive = (snap.getLong("activeViewers") ?: 0L).coerceAtLeast(0L)
                val currAndroid = (snap.getLong("androidViewers") ?: 0L).coerceAtLeast(0L)

                val nextActive = (currActive - 1L).coerceAtLeast(0L)
                val nextAndroid = (currAndroid - 1L).coerceAtLeast(0L)

                tx.update(
                    docRef,
                    mapOf(
                        "activeViewers" to nextActive,
                        "androidViewers" to nextAndroid,
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                )
                null
            }.await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            runCatching {
                handleFirestoreError(e, OperationType.UPDATE, path)
            }
            Result.failure(e)
        }
    }
}
