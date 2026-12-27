package com.example.ui.components

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Color as AndroidColor
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Tv
import androidx.compose.material.icons.filled.WarningAmber
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewFeature
import com.example.ui.theme.BroadcastCrimson
import com.example.ui.theme.CardBorder
import com.example.ui.theme.ElectricCyan
import com.example.ui.theme.ElevatedSlate
import com.example.ui.theme.ObsidianBg
import com.example.ui.theme.TextMuted
import com.google.firebase.FirebaseApp
import org.json.JSONObject

private const val TAG = "WebSuiteView"
private const val MAX_AUTO_RECOVERIES = 2

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun WebSuiteView(
    userGeminiApiKey: String = "",
    onSaveUserGeminiKey: (String) -> Unit = {},
    onAiSearchRequested: (String) -> Unit,
    onAnalyzeChannelRequested: (name: String, group: String) -> Unit,
    onOpenLiveTranslationRequested: () -> Unit = {},
    onGoogleSignInRequested: (onResult: (idToken: String?, error: String?) -> Unit) -> Unit = { cb ->
        cb(null, null)
    },
    onSwitchToCinema: () -> Unit = {},
    modifier: Modifier = Modifier
) {
    var recoveryAttempt by remember { mutableIntStateOf(0) }
    var rendererFailedPermanently by remember { mutableStateOf(false) }

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(ObsidianBg)
            .testTag("web_suite_container")
    ) {
        if (rendererFailedPermanently) {
            RendererRecoveryCard(
                onReload = {
                    rendererFailedPermanently = false
                    recoveryAttempt += 1
                },
                onSwitchToCinema = onSwitchToCinema,
                modifier = Modifier.align(Alignment.Center)
            )
        } else {
            key(recoveryAttempt) {
                WebSuiteInstance(
                    userGeminiApiKey = userGeminiApiKey,
                    onSaveUserGeminiKey = onSaveUserGeminiKey,
                    onAiSearchRequested = onAiSearchRequested,
                    onAnalyzeChannelRequested = onAnalyzeChannelRequested,
                    onOpenLiveTranslationRequested = onOpenLiveTranslationRequested,
                    onGoogleSignInRequested = onGoogleSignInRequested,
                    onRendererGone = { didCrash ->
                        Log.e(
                            TAG,
                            "WebView renderer terminated (didCrash=$didCrash, attempt=$recoveryAttempt)"
                        )
                        if (recoveryAttempt < MAX_AUTO_RECOVERIES) {
                            recoveryAttempt += 1
                        } else {
                            rendererFailedPermanently = true
                        }
                    }
                )
            }
        }
    }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
private fun WebSuiteInstance(
    userGeminiApiKey: String,
    onSaveUserGeminiKey: (String) -> Unit,
    onAiSearchRequested: (String) -> Unit,
    onAnalyzeChannelRequested: (name: String, group: String) -> Unit,
    onOpenLiveTranslationRequested: () -> Unit,
    onGoogleSignInRequested: (onResult: (idToken: String?, error: String?) -> Unit) -> Unit,
    onRendererGone: (didCrash: Boolean) -> Unit
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val mainHandler = remember { Handler(Looper.getMainLooper()) }

    val webView = remember(context) {
        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(context))
            .build()

        WebView(context).apply {
            setBackgroundColor(AndroidColor.parseColor("#080C14"))
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false)
            }
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                mediaPlaybackRequiresUserGesture = false
                allowFileAccess = false
                allowContentAccess = false
                setGeolocationEnabled(false)
                @Suppress("DEPRECATION")
                saveFormData = false
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    safeBrowsingEnabled = true
                }
                mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
                useWideViewPort = true
                loadWithOverviewMode = true
            }
            if (WebViewFeature.isFeatureSupported(WebViewFeature.REQUESTED_WITH_HEADER_ALLOW_LIST)) {
                runCatching {
                    WebSettingsCompat.setRequestedWithHeaderOriginAllowList(settings, emptySet())
                }
            }
            runCatching {
                CookieManager.getInstance().setAcceptCookie(true)
                CookieManager.getInstance().setAcceptThirdPartyCookies(this, false)
            }
            webChromeClient = WebChromeClient()
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest
                ): WebResourceResponse? {
                    return assetLoader.shouldInterceptRequest(request.url)
                }

                override fun onPageFinished(view: WebView, url: String?) {
                    super.onPageFinished(view, url)
                    val cleanKey = userGeminiApiKey.trim()
                    if (cleanKey.isNotEmpty()) {
                        runCatching {
                            val quotedKey = JSONObject.quote(cleanKey)
                            view.evaluateJavascript(
                                "try{localStorage.setItem('sf_user_gemini_key',$quotedKey);window.dispatchEvent(new Event('admxtv-byok-sync'));}catch(_){}",
                                null
                            )
                        }
                    }
                    runCatching {
                        val app = FirebaseApp.getApps(context.applicationContext).firstOrNull()
                        val opts = app?.options
                        if (opts != null && !opts.apiKey.isNullOrBlank()) {
                            val cfgJson = JSONObject().apply {
                                put("apiKey", opts.apiKey)
                                put("projectId", opts.projectId)
                                put("applicationId", opts.applicationId)
                                put("appId", opts.applicationId)
                                opts.storageBucket?.let { put("storageBucket", it) }
                                opts.gcmSenderId?.let { put("messagingSenderId", it) }
                            }
                            view.evaluateJavascript(
                                "window.__ADMXTV_FIREBASE_CONFIG__ = ${cfgJson};",
                                null
                            )
                        }
                    }
                }

                override fun shouldOverrideUrlLoading(
                    view: WebView,
                    request: WebResourceRequest
                ): Boolean {
                    val uri = request.url
                    if (uri.host == "appassets.androidplatform.net") {
                        val lowerPath = (uri.path ?: "").lowercase()
                        if (lowerPath == "/assets/web/web/account" || lowerPath == "/assets/web/web/account/" || lowerPath == "/assets/web/web/account.html") {
                            view.loadUrl("https://appassets.androidplatform.net/assets/web/account.html?from=web")
                            return true
                        }
                        if (lowerPath == "/assets/web/tg/account" || lowerPath == "/assets/web/tg/account/" || lowerPath == "/assets/web/tg/account.html") {
                            view.loadUrl("https://appassets.androidplatform.net/assets/web/account.html?from=tg")
                            return true
                        }
                        return false
                    }
                    return try {
                        val intent = Intent(Intent.ACTION_VIEW, uri)
                        context.startActivity(intent)
                        true
                    } catch (_: Exception) {
                        false
                    }
                }

                override fun onRenderProcessGone(
                    view: WebView,
                    detail: RenderProcessGoneDetail
                ): Boolean {
                    val crashed = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        detail.didCrash()
                    } else {
                        true
                    }
                    try {
                        (view.parent as? ViewGroup)?.removeView(view)
                        view.removeAllViews()
                        view.destroy()
                    } catch (_: Exception) {
                    }
                    mainHandler.post { onRendererGone(crashed) }
                    return true
                }
            }

            addJavascriptInterface(
                object {
                    @JavascriptInterface
                    fun openAiSearch(query: String) {
                        mainHandler.post { onAiSearchRequested(query) }
                    }

                    @JavascriptInterface
                    fun analyzeCurrentChannel(name: String, group: String) {
                        mainHandler.post { onAnalyzeChannelRequested(name, group) }
                    }

                    @JavascriptInterface
                    fun openLiveTranslation() {
                        mainHandler.post { onOpenLiveTranslationRequested() }
                    }

                    @JavascriptInterface
                    fun saveUserGeminiKey(rawKey: String) {
                        mainHandler.post { onSaveUserGeminiKey(rawKey) }
                    }

                    @JavascriptInterface
                    fun requestGoogleSignIn() {
                        mainHandler.post {
                            onGoogleSignInRequested { idToken, error ->
                                mainHandler.post {
                                    runCatching {
                                        if (!idToken.isNullOrBlank()) {
                                            val quoted = JSONObject.quote(idToken)
                                            evaluateJavascript(
                                                "window.__admxtvOnNativeIdToken && window.__admxtvOnNativeIdToken($quoted);",
                                                null
                                            )
                                        } else {
                                            val quotedErr = JSONObject.quote(error ?: "")
                                            evaluateJavascript(
                                                "window.__admxtvOnNativeAuthError && window.__admxtvOnNativeAuthError($quotedErr);",
                                                null
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                },
                "AndroidADMxTV"
            )

            loadUrl("https://appassets.androidplatform.net/assets/web/WEB/index.html")
        }
    }

    DisposableEffect(lifecycleOwner, webView) {
        val observer = LifecycleEventObserver { _, event ->
            when (event) {
                Lifecycle.Event.ON_PAUSE -> webView.onPause()
                Lifecycle.Event.ON_RESUME -> webView.onResume()
                else -> Unit
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose {
            lifecycleOwner.lifecycle.removeObserver(observer)
            try {
                webView.evaluateJavascript(
                    "if (window.__admxtvCleanup) window.__admxtvCleanup();",
                    null
                )
            } catch (_: Exception) {
            }
            try {
                webView.stopLoading()
                webView.onPause()
                webView.loadUrl("about:blank")
                (webView.parent as? ViewGroup)?.removeView(webView)
                webView.removeAllViews()
                webView.destroy()
            } catch (_: Exception) {
            }
        }
    }

    AndroidView(
        factory = { webView },
        modifier = Modifier.fillMaxSize()
    )
}

@Composable
private fun RendererRecoveryCard(
    onReload: () -> Unit,
    onSwitchToCinema: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        color = ElevatedSlate,
        shape = RoundedCornerShape(16.dp),
        border = BorderStroke(1.dp, CardBorder),
        modifier = modifier
            .padding(24.dp)
            .widthIn(max = 380.dp)
            .testTag("webview_crash_recovery")
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(12.dp),
            modifier = Modifier.padding(20.dp)
        ) {
            Icon(
                imageVector = Icons.Default.WarningAmber,
                contentDescription = null,
                tint = ElectricCyan,
                modifier = Modifier.size(36.dp)
            )
            Text(
                text = "Web Player Interrupted",
                style = MaterialTheme.typography.titleMedium,
                color = Color.White
            )
            Text(
                text = "The WebView renderer closed due to memory or graphics pressure. Reload Web mode or switch to the hardware Cinema player.",
                style = MaterialTheme.typography.bodySmall,
                color = TextMuted,
                textAlign = TextAlign.Center
            )
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedButton(
                    onClick = onSwitchToCinema,
                    border = BorderStroke(1.dp, ElectricCyan.copy(alpha = 0.5f))
                ) {
                    Icon(
                        imageVector = Icons.Default.Tv,
                        contentDescription = null,
                        tint = ElectricCyan,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text("Cinema", color = Color.White)
                }
                Button(
                    onClick = onReload,
                    colors = ButtonDefaults.buttonColors(containerColor = BroadcastCrimson)
                ) {
                    Icon(
                        imageVector = Icons.Default.Refresh,
                        contentDescription = null,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text("Reload Web")
                }
            }
        }
    }
}
