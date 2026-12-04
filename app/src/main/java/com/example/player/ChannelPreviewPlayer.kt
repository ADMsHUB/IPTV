package com.example.player

import android.content.Context
import android.net.Uri
import android.view.TextureView
import androidx.annotation.OptIn
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.VideoSize
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.exoplayer.DefaultLoadControl
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.exoplayer.trackselection.DefaultTrackSelector
import com.example.data.M3uRepository
import com.example.model.Channel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

private const val PREVIEW_UA =
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36"

data class PreviewPlayerState(
    val activeUrl: String? = null,
    val isBuffering: Boolean = false,
    val isVideoReady: Boolean = false,
    val hasError: Boolean = false,
    val isMuted: Boolean = true
)

@OptIn(UnstableApi::class)
class ChannelPreviewPlayer(context: Context) {

    private val trackSelector = DefaultTrackSelector(context).apply {
        parameters = buildUponParameters()
            .setMaxVideoSize(480, 270)
            .setMaxVideoBitrate(500_000)
            .build()
    }

    private val loadControl = DefaultLoadControl.Builder()
        .setBufferDurationsMs(
            /* minBufferMs = */ 2_000,
            /* maxBufferMs = */ 8_000,
            /* bufferForPlaybackMs = */ 400,
            /* bufferForPlaybackAfterRebufferMs = */ 1_000
        )
        .setPrioritizeTimeOverSizeThresholds(true)
        .build()

    private val httpFactory = DefaultHttpDataSource.Factory()
        .setUserAgent(PREVIEW_UA)
        .setConnectTimeoutMs(6_000)
        .setReadTimeoutMs(8_000)
        .setAllowCrossProtocolRedirects(true)

    val player: ExoPlayer = ExoPlayer.Builder(context)
        .setTrackSelector(trackSelector)
        .setLoadControl(loadControl)
        .setMediaSourceFactory(DefaultMediaSourceFactory(httpFactory))
        .build()
        .apply {
            volume = 0f
            repeatMode = Player.REPEAT_MODE_ONE
        }

    private val _state = MutableStateFlow(PreviewPlayerState())
    val state: StateFlow<PreviewPlayerState> = _state.asStateFlow()

    private var activeOriginalUrl: String = ""
    private var triedProxyFallback = false
    private var attachedTextureView: TextureView? = null

    init {
        player.addListener(object : Player.Listener {
            override fun onPlaybackStateChanged(playbackState: Int) {
                val ready = playbackState == Player.STATE_READY
                val buffering = playbackState == Player.STATE_BUFFERING
                _state.value = _state.value.copy(
                    isBuffering = buffering,
                    isVideoReady = ready || (_state.value.isVideoReady && playbackState != Player.STATE_IDLE),
                    hasError = if (ready) false else _state.value.hasError
                )
            }

            override fun onRenderedFirstFrame() {
                _state.value = _state.value.copy(
                    isBuffering = false,
                    isVideoReady = true,
                    hasError = false
                )
            }

            override fun onVideoSizeChanged(videoSize: VideoSize) {
                if (videoSize.width > 0 && videoSize.height > 0) {
                    _state.value = _state.value.copy(isVideoReady = true)
                }
            }

            override fun onPlayerError(error: PlaybackException) {
                if (!triedProxyFallback &&
                    activeOriginalUrl.isNotBlank() &&
                    !activeOriginalUrl.startsWith(M3uRepository.PROXY_URL)
                ) {
                    triedProxyFallback = true
                    val proxied = "${M3uRepository.PROXY_URL}?url=${Uri.encode(activeOriginalUrl)}"
                    preparePreviewUri(proxied, activeOriginalUrl)
                } else {
                    _state.value = _state.value.copy(
                        isBuffering = false,
                        isVideoReady = false,
                        hasError = true
                    )
                }
            }
        })
    }

    fun attachTextureView(textureView: TextureView?) {
        if (attachedTextureView === textureView) return
        attachedTextureView = textureView
        player.setVideoTextureView(textureView)
    }

    fun detachTextureView(textureView: TextureView?) {
        if (textureView != null && attachedTextureView === textureView) {
            attachedTextureView = null
            player.setVideoTextureView(null)
        }
    }

    fun startPreview(channel: Channel) {
        val url = channel.streamUrl.trim()
        if (url.isBlank()) {
            stopPreview()
            return
        }
        if (activeOriginalUrl == url && _state.value.activeUrl == url && !_state.value.hasError) {
            return
        }

        activeOriginalUrl = url
        triedProxyFallback = false

        val headers = mutableMapOf(
            "Accept" to "*/*",
            "Accept-Language" to "en-US,en;q=0.9"
        )
        channel.referrer?.takeIf { it.isNotBlank() }?.let { ref ->
            headers["Referer"] = ref
            runCatching {
                val parsed = Uri.parse(ref)
                if (!parsed.scheme.isNullOrBlank() && !parsed.host.isNullOrBlank()) {
                    headers["Origin"] = "${parsed.scheme}://${parsed.host}"
                }
            }
        }
        httpFactory.setUserAgent(channel.userAgent?.takeIf { it.isNotBlank() } ?: PREVIEW_UA)
        httpFactory.setDefaultRequestProperties(headers)

        _state.value = _state.value.copy(
            activeUrl = url,
            isBuffering = true,
            isVideoReady = false,
            hasError = false
        )
        preparePreviewUri(url, url)
    }

    private fun preparePreviewUri(playUrl: String, sourceHintUrl: String) {
        val clean = sourceHintUrl.lowercase().substringBefore('?')
        val mime = when {
            clean.endsWith(".m3u8") || sourceHintUrl.lowercase().contains(".m3u8") -> MimeTypes.APPLICATION_M3U8
            clean.endsWith(".mpd") || sourceHintUrl.lowercase().contains(".mpd") -> MimeTypes.APPLICATION_MPD
            clean.endsWith(".mp4") -> MimeTypes.VIDEO_MP4
            clean.endsWith(".mkv") -> MimeTypes.VIDEO_MATROSKA
            else -> null
        }
        val builder = MediaItem.Builder().setUri(playUrl)
        if (mime != null) builder.setMimeType(mime)

        player.stop()
        player.clearMediaItems()
        player.setMediaItem(builder.build())
        player.volume = if (_state.value.isMuted) 0f else 1f
        player.playWhenReady = true
        player.prepare()
    }

    fun toggleMute() {
        val nextMuted = !_state.value.isMuted
        player.volume = if (nextMuted) 0f else 1f
        _state.value = _state.value.copy(isMuted = nextMuted)
    }

    fun stopPreview() {
        activeOriginalUrl = ""
        triedProxyFallback = false
        player.stop()
        player.clearMediaItems()
        _state.value = PreviewPlayerState(isMuted = _state.value.isMuted)
    }

    fun release() {
        player.setVideoTextureView(null)
        attachedTextureView = null
        player.release()
    }
}
