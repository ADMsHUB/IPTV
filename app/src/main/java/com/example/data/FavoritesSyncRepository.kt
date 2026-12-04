package com.example.data

import android.content.Context
import androidx.annotation.Keep
import com.example.model.Channel
import com.google.firebase.Firebase
import com.google.firebase.FirebaseApp
import com.google.firebase.Timestamp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.auth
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
import java.security.MessageDigest

@Keep
@IgnoreExtraProperties
data class FavoriteChannel(
    @DocumentId val id: String = "",
    val userId: String = "",
    val channelName: String = "",
    val streamUrl: String = "",
    val logoUrl: String = "",
    val group: String = "General",
    val mediaType: String = "live",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    fun toChannel(): Channel = Channel(
        id = id.ifBlank { "fav_${streamUrl.hashCode()}" },
        name = channelName,
        logoUrl = logoUrl,
        streamUrl = streamUrl,
        group = group,
        isLive = mediaType != "movie",
        isMovie = mediaType == "movie"
    )
}

class FavoritesSyncRepository(
    private val db: FirebaseFirestore?,
    private val auth: FirebaseAuth? = null
) {
    constructor(context: Context) : this(
        db = resolveFirestoreInstance(context),
        auth = if (FirebaseApp.getApps(context.applicationContext).isNotEmpty()) {
            Firebase.auth
        } else {
            null
        }
    )

    private fun requireUserId(): String {
        return auth?.currentUser?.uid?.takeIf { it.isNotBlank() }
            ?: throw IllegalStateException("User must be signed in with Google before accessing Firestore.")
    }

    fun observeFavorites(userId: String): Flow<List<FavoriteChannel>> = flow {
        val firestore = db ?: return@flow emitAll(emptyFlow())
        val uid = userId.takeIf { it.isNotBlank() } ?: requireUserId()
        val path = "users/$uid/favorites"
        emitAll(
            firestore.collection("users").document(uid).collection("favorites")
                .snapshots()
                .map { snapshot ->
                    snapshot.toObjects(
                        FavoriteChannel::class.java,
                        DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                    ).sortedByDescending { it.updatedAt ?: it.createdAt ?: Timestamp(0, 0) }
                }
                .catch { error ->
                    val firestoreError = generateSequence(error) { it.cause }
                        .filterIsInstance<FirebaseFirestoreException>()
                        .firstOrNull()
                    if (firestoreError == null && error is CancellationException) throw error
                    val exceptionToLog = firestoreError ?: (error as? Exception)
                    if (exceptionToLog != null && auth?.currentUser?.uid == uid) {
                        handleFirestoreError(exceptionToLog, OperationType.LIST, path)
                    }
                    throw error
                }
        )
    }

    suspend fun setFavorite(userId: String, channel: Channel, favorited: Boolean): Result<Unit> {
        val firestore = db ?: return Result.failure(IllegalStateException("Cloud sync unavailable in this build."))
        val docId = favoriteDocId(channel.name)
        val docPath = "users/$userId/favorites/$docId"
        return try {
            val uid = requireUserId()
            check(uid == userId) { "Signed-in user changed; refusing cross-user write." }

            val cleanName = channel.name.trim().take(160)
            val cleanUrl = channel.streamUrl.trim().take(600)
            require(cleanName.isNotEmpty()) { "Channel name must not be blank." }
            require(cleanUrl.startsWith("http://") || cleanUrl.startsWith("https://")) {
                "Stream URL must use http:// or https://"
            }

            val docRef = firestore.collection("users").document(uid).collection("favorites").document(docId)
            if (favorited) {
                val existing = docRef.get().await()
                if (existing.exists()) {
                    docRef.update(
                        mapOf(
                            "channelName" to cleanName,
                            "streamUrl" to cleanUrl,
                            "logoUrl" to channel.logoUrl.trim().take(600),
                            "group" to channel.group.trim().ifBlank { "General" }.take(80),
                            "mediaType" to if (channel.isMovie) "movie" else "live",
                            "updatedAt" to FieldValue.serverTimestamp()
                        )
                    ).await()
                } else {
                    val payload = mapOf(
                        "userId" to uid,
                        "channelName" to cleanName,
                        "streamUrl" to cleanUrl,
                        "logoUrl" to channel.logoUrl.trim().take(600),
                        "group" to channel.group.trim().ifBlank { "General" }.take(80),
                        "mediaType" to if (channel.isMovie) "movie" else "live",
                        "createdAt" to FieldValue.serverTimestamp(),
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                    docRef.set(payload).await()
                }
            } else {
                docRef.delete().await()
            }
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(
                e,
                if (favorited) OperationType.WRITE else OperationType.DELETE,
                docPath
            )
            Result.failure(e)
        }
    }

    suspend fun syncLocalChannelsToCloud(userId: String, localChannels: List<Channel>): Result<Unit> {
        val firestore = db ?: return Result.failure(IllegalStateException("Cloud sync unavailable in this build."))
        return try {
            val uid = requireUserId()
            check(uid == userId) { "Signed-in user changed; refusing cross-user sync." }
            for (channel in localChannels) {
                val cleanUrl = channel.streamUrl.trim()
                if (cleanUrl.startsWith("http://") || cleanUrl.startsWith("https://")) {
                    val docId = favoriteDocId(channel.name)
                    val docRef = firestore.collection("users").document(uid).collection("favorites").document(docId)
                    val snap = docRef.get().await()
                    if (!snap.exists()) {
                        setFavorite(uid, channel, favorited = true)
                    }
                }
            }
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, "users/$userId/favorites")
            Result.failure(e)
        }
    }

    suspend fun registerSignedInUserTelemetry(userId: String): Result<Unit> {
        val firestore = db ?: return Result.success(Unit)
        return try {
            val uid = requireUserId()
            check(uid == userId) { "Signed-in user mismatch for telemetry." }

            val userRef = firestore.collection("users").document(uid)
            val snap = userRef.get().await()
            if (!snap.exists()) {
                userRef.set(
                    mapOf(
                        "userId" to uid,
                        "platform" to "android",
                        "createdAt" to FieldValue.serverTimestamp(),
                        "lastSeenAt" to FieldValue.serverTimestamp()
                    )
                ).await()

                val metricsRef = firestore.collection("public_metrics").document("live")
                firestore.runTransaction { tx ->
                    val metricSnap = tx.get(metricsRef)
                    if (!metricSnap.exists()) {
                        tx.set(
                            metricsRef,
                            mapOf(
                                "totalUsers" to 1,
                                "guestUsers" to 0,
                                "signedInUsers" to 1,
                                "totalDownloads" to 0,
                                "androidDownloads" to 0,
                                "windowsDownloads" to 0,
                                "macosDownloads" to 0,
                                "linuxDownloads" to 0,
                                "iosDownloads" to 0,
                                "webDownloads" to 0,
                                "updatedAt" to FieldValue.serverTimestamp()
                            )
                        )
                    } else {
                        val currTotal = metricSnap.getLong("totalUsers") ?: 0L
                        val currSignedIn = metricSnap.getLong("signedInUsers") ?: 0L
                        tx.update(
                            metricsRef,
                            mapOf(
                                "totalUsers" to currTotal + 1L,
                                "signedInUsers" to currSignedIn + 1L,
                                "updatedAt" to FieldValue.serverTimestamp()
                            )
                        )
                    }
                    null
                }.await()
            } else {
                userRef.update(
                    mapOf(
                        "platform" to "android",
                        "lastSeenAt" to FieldValue.serverTimestamp()
                    )
                ).await()
            }
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (_: Exception) {
            // Non-blocking telemetry failure
            Result.success(Unit)
        }
    }

    companion object {
        fun favoriteDocId(channelName: String): String {
            val digest = MessageDigest.getInstance("SHA-256")
                .digest(channelName.trim().lowercase().toByteArray(Charsets.UTF_8))
            val hex = digest.joinToString("") { "%02x".format(it) }.take(32)
            return "fav_$hex"
        }
    }
}
