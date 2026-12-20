package com.example.auth

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.util.Base64
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.CloudSync
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.filled.Send
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.credentials.CredentialManager
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.R
import com.example.data.LivePlatformConfigRepository
import com.example.ui.theme.BroadcastCrimson
import com.example.ui.theme.CardBorder
import com.example.ui.theme.CardSlate
import com.example.ui.theme.ElectricCyan
import com.example.ui.theme.ElevatedSlate
import com.example.ui.theme.LiveEmerald
import com.example.ui.theme.TextMuted
import com.google.firebase.Firebase
import com.google.firebase.FirebaseApp
import com.google.firebase.auth.FirebaseAuthException
import com.google.firebase.auth.auth
import com.google.firebase.auth.userProfileChangeRequest
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.security.SecureRandom

enum class AuthTab(val label: String) {
    GOOGLE("Google"),
    EMAIL("Email"),
    TELEGRAM("Telegram")
}

object TelegramOidcAuth {
    private const val PREFS_NAME = "admxtv_tg_oidc_prefs"
    private const val KEY_STATE = "oidc_state"
    private const val KEY_VERIFIER = "oidc_verifier"
    private const val KEY_REDIRECT = "oidc_redirect"
    private const val API_BASE = "https://ipxtv.xup.workers.dev"
    private const val REDIRECT_URI = "https://axtv.xup.workers.dev/auth.html"
    private const val DEFAULT_CLIENT_ID = "7638585142"
    private const val DEFAULT_AUTH_URL = "https://oauth.telegram.org/auth"
    private const val STATE_PREFIX = "admxtv_app_"

    private val tgBlue = Color(0xFF229ED9)
    val accentColor: Color get() = tgBlue

    private fun randomBase64Url(byteLen: Int): String {
        val bytes = ByteArray(byteLen)
        SecureRandom().nextBytes(bytes)
        return Base64.encodeToString(bytes, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)
    }

    private fun sha256Base64Url(input: String): String {
        val digest = MessageDigest.getInstance("SHA-256").digest(input.toByteArray(Charsets.UTF_8))
        return Base64.encodeToString(digest, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)
    }

    fun isTelegramCallbackUri(uri: Uri?): Boolean {
        return uri != null &&
            uri.scheme.equals("admxtv", ignoreCase = true) &&
            uri.host.equals("auth", ignoreCase = true) &&
            (uri.path?.startsWith("/telegram") == true)
    }

    private fun clearPrefs(context: Context) {
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .remove(KEY_STATE)
            .remove(KEY_VERIFIER)
            .remove(KEY_REDIRECT)
            .apply()
    }

    fun launchSignIn(
        context: Context,
        scope: CoroutineScope,
        onError: (String) -> Unit,
        onLaunched: () -> Unit = {}
    ) {
        scope.launch {
            try {
                val (clientId, authEndpoint, enabled) = withContext(Dispatchers.IO) {
                    runCatching {
                        val conn = (URL("$API_BASE/auth/telegram/config").openConnection() as HttpURLConnection).apply {
                            requestMethod = "GET"
                            connectTimeout = 6000
                            readTimeout = 6000
                        }
                        try {
                            if (conn.responseCode in 200..299) {
                                val text = conn.inputStream.bufferedReader().use { it.readText() }
                                val json = JSONObject(text)
                                Triple(
                                    json.optString("oidcClientId").ifBlank { DEFAULT_CLIENT_ID },
                                    json.optString("oidcAuthEndpoint").ifBlank { DEFAULT_AUTH_URL },
                                    json.optBoolean("oidcEnabled", true)
                                )
                            } else {
                                Triple(DEFAULT_CLIENT_ID, DEFAULT_AUTH_URL, true)
                            }
                        } finally {
                            conn.disconnect()
                        }
                    }.getOrElse { Triple(DEFAULT_CLIENT_ID, DEFAULT_AUTH_URL, true) }
                }

                if (!enabled) {
                    onError("Telegram OIDC is not configured on ipxtv Worker yet.")
                    return@launch
                }

                val verifier = randomBase64Url(48)
                val challenge = sha256Base64Url(verifier)
                val state = STATE_PREFIX + randomBase64Url(24)

                context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                    .edit()
                    .putString(KEY_STATE, state)
                    .putString(KEY_VERIFIER, verifier)
                    .putString(KEY_REDIRECT, REDIRECT_URI)
                    .apply()

                val authUri = Uri.parse(authEndpoint).buildUpon()
                    .appendQueryParameter("client_id", clientId)
                    .appendQueryParameter("redirect_uri", REDIRECT_URI)
                    .appendQueryParameter("response_type", "code")
                    .appendQueryParameter("scope", "openid profile")
                    .appendQueryParameter("state", state)
                    .appendQueryParameter("code_challenge", challenge)
                    .appendQueryParameter("code_challenge_method", "S256")
                    .build()

                val intent = Intent(Intent.ACTION_VIEW, authUri).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                context.startActivity(intent)
                onLaunched()
            } catch (e: Exception) {
                clearPrefs(context)
                onError(e.localizedMessage ?: "Could not open Telegram login.")
            }
        }
    }

    fun handleCallback(
        context: Context,
        uri: Uri,
        scope: CoroutineScope,
        onSuccess: (String) -> Unit,
        onError: (String) -> Unit
    ) {
        if (!isTelegramCallbackUri(uri)) return
        val errorParam = uri.getQueryParameter("error")
        val code = uri.getQueryParameter("code").orEmpty()
        val state = uri.getQueryParameter("state").orEmpty()

        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val savedState = prefs.getString(KEY_STATE, null)
        val verifier = prefs.getString(KEY_VERIFIER, null)
        val redirectUri = prefs.getString(KEY_REDIRECT, REDIRECT_URI) ?: REDIRECT_URI
        clearPrefs(context)

        if (!errorParam.isNullOrBlank()) {
            onError("Telegram login was cancelled or denied.")
            return
        }
        if (savedState.isNullOrBlank() || savedState != state) {
            onError("Invalid Telegram OAuth state. Please try again.")
            return
        }
        if (code.isBlank() || verifier.isNullOrBlank()) {
            onError("Missing Telegram OAuth code or verifier.")
            return
        }
        if (FirebaseApp.getApps(context).isEmpty()) {
            onError("Firebase Auth is not initialized in this build.")
            return
        }

        scope.launch {
            try {
                val (ok, tokenOrError, displayName, photoUrl) = withContext(Dispatchers.IO) {
                    val conn = (URL("$API_BASE/auth/telegram").openConnection() as HttpURLConnection).apply {
                        requestMethod = "POST"
                        connectTimeout = 8000
                        readTimeout = 8000
                        doOutput = true
                        setRequestProperty("Content-Type", "application/json")
                    }
                    try {
                        val payload = JSONObject().apply {
                            put("mode", "oidc")
                            put("code", code)
                            put("codeVerifier", verifier)
                            put("redirectUri", redirectUri)
                        }
                        conn.outputStream.use { it.write(payload.toString().toByteArray(Charsets.UTF_8)) }
                        val codeHttp = conn.responseCode
                        val stream = if (codeHttp in 200..299) conn.inputStream else conn.errorStream
                        val body = stream?.bufferedReader()?.use { it.readText() }.orEmpty()
                        val json = JSONObject(body.ifBlank { "{}" })
                        if (codeHttp in 200..299 && json.optBoolean("ok") && json.optString("customToken").isNotBlank()) {
                            val userObj = json.optJSONObject("user")
                            val fullName = listOf(
                                userObj?.optString("firstName").orEmpty(),
                                userObj?.optString("lastName").orEmpty()
                            ).filter { it.isNotBlank() }.joinToString(" ").trim()
                            Quad(true, json.optString("customToken"), fullName, userObj?.optString("photoUrl").orEmpty())
                        } else {
                            Quad(false, json.optString("error").ifBlank { "Telegram login failed (HTTP $codeHttp)" }, "", "")
                        }
                    } finally {
                        conn.disconnect()
                    }
                }

                if (!ok) {
                    onError(tokenOrError)
                    return@launch
                }

                val authResult = Firebase.auth.signInWithCustomToken(tokenOrError).await()
                val user = authResult.user
                if (user != null && (displayName.isNotBlank() || photoUrl.isNotBlank())) {
                    runCatching {
                        user.updateProfile(
                            userProfileChangeRequest {
                                if (displayName.isNotBlank()) this.displayName = displayName.take(60)
                                if (photoUrl.startsWith("https://")) this.photoUri = Uri.parse(photoUrl)
                            }
                        ).await()
                    }
                }
                val label = displayName.ifBlank { user?.uid ?: "Telegram User" }
                onSuccess("Signed in via Telegram as $label")
            } catch (e: Exception) {
                onError(e.localizedMessage ?: "Telegram sign-in failed.")
            }
        }
    }

    private data class Quad(val ok: Boolean, val tokenOrError: String, val displayName: String, val photoUrl: String)
}

private fun formatFirebaseAuthError(err: Throwable): String {
    val code = (err as? FirebaseAuthException)?.errorCode.orEmpty()
    return when {
        code.contains("INVALID_CREDENTIAL", true) ||
            code.contains("WRONG_PASSWORD", true) ||
            code.contains("USER_NOT_FOUND", true) -> "Incorrect email or password."
        code.contains("EMAIL_ALREADY_IN_USE", true) -> "An account already exists with this email. Switch to Sign In."
        code.contains("WEAK_PASSWORD", true) -> "Password must be at least 6 characters."
        code.contains("OPERATION_NOT_ALLOWED", true) -> "Email/Password sign-in is disabled in Firebase Console."
        code.contains("INVALID_EMAIL", true) -> "Please enter a valid email address."
        else -> err.localizedMessage ?: "Authentication failed. Please try again."
    }
}

@Composable
fun UnifiedAuthDialog(
    credentialManager: CredentialManager,
    onDismiss: () -> Unit,
    onAuthSuccess: (message: String) -> Unit,
    onGoogleIdTokenReceived: (String) -> Unit = {}
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val livePlatform by LivePlatformConfigRepository.platformConfig.collectAsStateWithLifecycle()
    val registrationEnabled = livePlatform.registrationEnabled
    var activeTab by remember { mutableStateOf(AuthTab.GOOGLE) }
    var isSignUp by remember { mutableStateOf(false) }
    var displayName by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var isLoading by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }
    var infoMsg by remember { mutableStateOf<String?>(null) }

    Dialog(
        onDismissRequest = { if (!isLoading) onDismiss() },
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            color = ElevatedSlate,
            shape = RoundedCornerShape(22.dp),
            border = BorderStroke(1.dp, CardBorder),
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .widthIn(max = 430.dp)
        ) {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(12.dp),
                modifier = Modifier
                    .verticalScroll(rememberScrollState())
                    .padding(22.dp)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Image(
                        painter = painterResource(id = R.drawable.admxtv_launcher_fg),
                        contentDescription = "ADMxTV",
                        contentScale = ContentScale.Crop,
                        modifier = Modifier
                            .size(40.dp)
                            .clip(RoundedCornerShape(10.dp))
                    )
                    Spacer(modifier = Modifier.width(10.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Sign in to ADMxTV",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold,
                            color = Color.White
                        )
                        Text(
                            text = "Google • Email • Telegram",
                            style = MaterialTheme.typography.labelSmall,
                            color = TextMuted
                        )
                    }
                    IconButton(
                        onClick = onDismiss,
                        enabled = !isLoading,
                        modifier = Modifier.testTag("auth_dialog_close_button")
                    ) {
                        Icon(
                            imageVector = Icons.Default.Close,
                            contentDescription = "Close sign-in dialog",
                            tint = TextMuted
                        )
                    }
                }

                // Unified 3-method tab selector
                Row(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    AuthTab.entries.forEach { tab ->
                        val selected = activeTab == tab
                        FilterChip(
                            selected = selected,
                            onClick = {
                                activeTab = tab
                                errorMsg = null
                                infoMsg = null
                            },
                            label = {
                                Text(
                                    text = tab.label,
                                    fontWeight = FontWeight.SemiBold,
                                    maxLines = 1
                                )
                            },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = CardSlate,
                                selectedLabelColor = ElectricCyan,
                                labelColor = TextMuted
                            ),
                            border = FilterChipDefaults.filterChipBorder(
                                enabled = true,
                                selected = selected,
                                borderColor = CardBorder,
                                selectedBorderColor = ElectricCyan.copy(alpha = 0.6f)
                            ),
                            modifier = Modifier
                                .weight(1f)
                                .heightIn(min = 48.dp)
                                .testTag("auth_tab_${tab.name.lowercase()}")
                        )
                    }
                }

                if (!errorMsg.isNullOrBlank()) {
                    Text(
                        text = errorMsg.orEmpty(),
                        style = MaterialTheme.typography.bodySmall,
                        color = BroadcastCrimson,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
                if (!infoMsg.isNullOrBlank()) {
                    Text(
                        text = infoMsg.orEmpty(),
                        style = MaterialTheme.typography.bodySmall,
                        color = LiveEmerald,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.fillMaxWidth()
                    )
                }

                when (activeTab) {
                    AuthTab.GOOGLE -> {
                        Text(
                            text = "One-tap Google Sign-In to sync Favorites, Watch Streak, and Ad-Free rewards across all your devices.",
                            style = MaterialTheme.typography.bodySmall,
                            color = TextMuted,
                            textAlign = TextAlign.Center
                        )
                        Button(
                            onClick = {
                                errorMsg = null
                                isLoading = true
                                onGoogleSignInClicked(
                                    context = context,
                                    credentialManager = credentialManager,
                                    onAuthSuccess = {
                                        isLoading = false
                                        onAuthSuccess("Signed in with Google")
                                    },
                                    onAuthError = { msg ->
                                        isLoading = false
                                        errorMsg = msg
                                    },
                                    scope = scope,
                                    onAuthCancelled = { isLoading = false },
                                    onIdTokenReceived = onGoogleIdTokenReceived
                                )
                            },
                            enabled = !isLoading,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = BroadcastCrimson,
                                contentColor = Color.White
                            ),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(50.dp)
                                .testTag("google_sign_in_button")
                        ) {
                            if (isLoading) {
                                CircularProgressIndicator(color = Color.White, strokeWidth = 2.dp, modifier = Modifier.size(20.dp))
                            } else {
                                Icon(Icons.Default.CloudSync, contentDescription = null, modifier = Modifier.size(20.dp))
                                Spacer(modifier = Modifier.width(8.dp))
                                Text("Continue with Google", fontWeight = FontWeight.Bold)
                            }
                        }
                    }

                    AuthTab.EMAIL -> {
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            OutlinedButton(
                                onClick = { isSignUp = false; errorMsg = null; infoMsg = null },
                                border = BorderStroke(1.dp, if (!isSignUp) ElectricCyan else CardBorder),
                                shape = RoundedCornerShape(999.dp),
                                modifier = Modifier
                                    .weight(1f)
                                    .heightIn(min = 48.dp)
                                    .testTag("email_mode_signin")
                            ) {
                                Text("Sign In", color = if (!isSignUp) ElectricCyan else TextMuted)
                            }
                            OutlinedButton(
                                onClick = {
                                    if (!registrationEnabled) {
                                        errorMsg = "New registrations are currently paused by the administrator."
                                        return@OutlinedButton
                                    }
                                    isSignUp = true
                                    errorMsg = null
                                    infoMsg = null
                                },
                                enabled = registrationEnabled,
                                border = BorderStroke(1.dp, if (isSignUp && registrationEnabled) ElectricCyan else CardBorder),
                                shape = RoundedCornerShape(999.dp),
                                modifier = Modifier
                                    .weight(1f)
                                    .heightIn(min = 48.dp)
                                    .testTag("email_mode_signup")
                            ) {
                                Text("Create Account", color = if (isSignUp && registrationEnabled) ElectricCyan else TextMuted)
                            }
                        }
                        if (!registrationEnabled) {
                            Text(
                                text = "New account registration is paused by admin. Existing accounts can still sign in.",
                                style = MaterialTheme.typography.bodySmall,
                                color = TextMuted,
                                textAlign = TextAlign.Center,
                                modifier = Modifier.fillMaxWidth()
                            )
                        }

                        val fieldColors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = ElectricCyan,
                            unfocusedBorderColor = CardBorder,
                            focusedTextColor = Color.White,
                            unfocusedTextColor = Color.White,
                            focusedLabelColor = ElectricCyan,
                            unfocusedLabelColor = TextMuted
                        )

                        if (isSignUp) {
                            OutlinedTextField(
                                value = displayName,
                                onValueChange = { displayName = it },
                                label = { Text("Display Name") },
                                singleLine = true,
                                colors = fieldColors,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .testTag("email_name_input")
                            )
                        }
                        OutlinedTextField(
                            value = email,
                            onValueChange = { email = it },
                            label = { Text("Email Address") },
                            singleLine = true,
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                            colors = fieldColors,
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("email_address_input")
                        )
                        OutlinedTextField(
                            value = password,
                            onValueChange = { password = it },
                            label = { Text("Password (min 6 chars)") },
                            singleLine = true,
                            visualTransformation = PasswordVisualTransformation(),
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                            colors = fieldColors,
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("email_password_input")
                        )

                        if (!isSignUp) {
                            Row(
                                horizontalArrangement = Arrangement.End,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                TextButton(
                                    onClick = {
                                        val cleanEmail = email.trim()
                                        if (cleanEmail.isBlank()) {
                                            errorMsg = "Enter your email address first."
                                            return@TextButton
                                        }
                                        if (FirebaseApp.getApps(context).isEmpty()) {
                                            errorMsg = "Firebase Auth is not initialized."
                                            return@TextButton
                                        }
                                        scope.launch {
                                            runCatching {
                                                Firebase.auth.sendPasswordResetEmail(cleanEmail).await()
                                            }.onSuccess {
                                                infoMsg = "Password reset link sent to your email."
                                                errorMsg = null
                                            }.onFailure { err ->
                                                errorMsg = formatFirebaseAuthError(err)
                                            }
                                        }
                                    },
                                    modifier = Modifier
                                        .heightIn(min = 48.dp)
                                        .testTag("email_forgot_password_button")
                                ) {
                                    Text("Forgot password?", color = ElectricCyan)
                                }
                            }
                        }

                        Button(
                            onClick = {
                                val cleanEmail = email.trim()
                                if (cleanEmail.isBlank() || password.length < 6) {
                                    errorMsg = "Enter a valid email and a password of at least 6 characters."
                                    return@Button
                                }
                                if (FirebaseApp.getApps(context).isEmpty()) {
                                    errorMsg = "Firebase Auth is not initialized."
                                    return@Button
                                }
                                errorMsg = null
                                isLoading = true
                                scope.launch {
                                    runCatching {
                                        if (isSignUp) {
                                            if (!registrationEnabled) {
                                                throw IllegalStateException("New registrations are currently paused by the administrator.")
                                            }
                                            val cred = Firebase.auth.createUserWithEmailAndPassword(cleanEmail, password).await()
                                            val cleanName = displayName.trim()
                                            if (cleanName.isNotBlank() && cred.user != null) {
                                                runCatching {
                                                    cred.user?.updateProfile(
                                                        userProfileChangeRequest { this.displayName = cleanName.take(60) }
                                                    )?.await()
                                                }
                                            }
                                            runCatching { cred.user?.sendEmailVerification()?.await() }
                                            "Account created! Verification email sent."
                                        } else {
                                            Firebase.auth.signInWithEmailAndPassword(cleanEmail, password).await()
                                            "Signed in as $cleanEmail"
                                        }
                                    }.onSuccess { msg ->
                                        isLoading = false
                                        onAuthSuccess(msg)
                                    }.onFailure { err ->
                                        isLoading = false
                                        errorMsg = formatFirebaseAuthError(err)
                                    }
                                }
                            },
                            enabled = !isLoading,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = BroadcastCrimson,
                                contentColor = Color.White
                            ),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(50.dp)
                                .testTag("email_submit_button")
                        ) {
                            if (isLoading) {
                                CircularProgressIndicator(color = Color.White, strokeWidth = 2.dp, modifier = Modifier.size(20.dp))
                            } else {
                                Icon(Icons.Default.Email, contentDescription = null, modifier = Modifier.size(20.dp))
                                Spacer(modifier = Modifier.width(8.dp))
                                Text(
                                    text = if (isSignUp) "Create Account with Email" else "Sign In with Email",
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }
                    }

                    AuthTab.TELEGRAM -> {
                        Text(
                            text = "Sign in securely via Telegram OpenID Connect (RS256 + PKCE). You will return to ADMxTV automatically after approving.",
                            style = MaterialTheme.typography.bodySmall,
                            color = TextMuted,
                            textAlign = TextAlign.Center
                        )
                        Button(
                            onClick = {
                                errorMsg = null
                                isLoading = true
                                TelegramOidcAuth.launchSignIn(
                                    context = context,
                                    scope = scope,
                                    onError = { msg ->
                                        isLoading = false
                                        errorMsg = msg
                                    },
                                    onLaunched = {
                                        isLoading = false
                                        infoMsg = "Complete sign-in in your browser to return automatically."
                                    }
                                )
                            },
                            enabled = !isLoading,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = TelegramOidcAuth.accentColor,
                                contentColor = Color.White
                            ),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(50.dp)
                                .testTag("telegram_sign_in_button")
                        ) {
                            if (isLoading) {
                                CircularProgressIndicator(color = Color.White, strokeWidth = 2.dp, modifier = Modifier.size(20.dp))
                            } else {
                                Icon(Icons.Default.Send, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(modifier = Modifier.width(8.dp))
                                Text("Continue with Telegram", fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                }
            }
        }
    }
}
