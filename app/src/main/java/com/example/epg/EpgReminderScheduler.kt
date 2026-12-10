package com.example.epg

import android.Manifest
import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.example.MainActivity
import com.example.R
import com.example.model.ShowReminder
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private const val TAG = "EpgReminderScheduler"

object EpgReminderScheduler {
    const val CHANNEL_ID = "admxtv_epg_reminders"
    const val EXTRA_REMINDER_ID = "extra_epg_reminder_id"
    const val EXTRA_TUNE_CHANNEL_ID = "extra_tune_channel_id"
    const val EXTRA_TUNE_CHANNEL_NAME = "extra_tune_channel_name"
    const val EXTRA_TUNE_STREAM_URL = "extra_tune_stream_url"
    const val EXTRA_PROGRAM_TITLE = "extra_epg_program_title"
    const val EXTRA_START_TIME_MS = "extra_epg_start_time_ms"

    fun ensureNotificationChannel(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
                ?: return
            val existing = manager.getNotificationChannel(CHANNEL_ID)
            if (existing == null) {
                val channel = NotificationChannel(
                    CHANNEL_ID,
                    context.getString(R.string.epg_notification_channel_name),
                    NotificationManager.IMPORTANCE_HIGH
                ).apply {
                    description = context.getString(R.string.epg_notification_channel_desc)
                }
                manager.createNotificationChannel(channel)
            }
        }
    }

    fun hasNotificationPermission(context: Context): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
    }

    fun scheduleReminder(context: Context, reminder: ShowReminder) {
        ensureNotificationChannel(context)
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
        val triggerMs = reminder.notifyAtMs.coerceAtLeast(System.currentTimeMillis() + 500L)
        val pendingIntent = buildBroadcastPendingIntent(context, reminder)
        runCatching {
            alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerMs, pendingIntent)
        }.onFailure { err ->
            Log.w(TAG, "Failed scheduling reminder alarm: ${err.message}")
        }
    }

    fun cancelReminder(context: Context, reminderId: String) {
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
        val intent = Intent(context, EpgReminderReceiver::class.java)
        val pendingIntent = PendingIntent.getBroadcast(
            context,
            reminderId.hashCode(),
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        runCatching { alarmManager.cancel(pendingIntent) }
    }

    fun postReminderNotification(
        context: Context,
        reminderId: String,
        channelId: String,
        channelName: String,
        streamUrl: String,
        programTitle: String,
        startTimeMs: Long
    ) {
        ensureNotificationChannel(context)
        if (!hasNotificationPermission(context)) return

        val launchIntent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra(EXTRA_TUNE_CHANNEL_ID, channelId)
            putExtra(EXTRA_TUNE_CHANNEL_NAME, channelName)
            putExtra(EXTRA_TUNE_STREAM_URL, streamUrl)
        }
        val contentPendingIntent = PendingIntent.getActivity(
            context,
            (reminderId.ifBlank { streamUrl }).hashCode(),
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val timeText = if (startTimeMs > 0L) {
            SimpleDateFormat("HH:mm", Locale.getDefault()).format(Date(startTimeMs))
        } else {
            "Soon"
        }

        val notification = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle("$programTitle • Starting at $timeText")
            .setContentText("$channelName is about to go live. Tap to watch now.")
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(contentPendingIntent)
            .addAction(0, context.getString(R.string.preview_watch_now), contentPendingIntent)
            .build()

        runCatching {
            NotificationManagerCompat.from(context)
                .notify((reminderId.ifBlank { programTitle }).hashCode(), notification)
        }.onFailure { err ->
            Log.w(TAG, "Unable to post reminder notification: ${err.message}")
        }
    }

    private fun buildBroadcastPendingIntent(context: Context, reminder: ShowReminder): PendingIntent {
        val intent = Intent(context, EpgReminderReceiver::class.java).apply {
            putExtra(EXTRA_REMINDER_ID, reminder.id)
            putExtra(EXTRA_TUNE_CHANNEL_ID, reminder.channelId)
            putExtra(EXTRA_TUNE_CHANNEL_NAME, reminder.channelName)
            putExtra(EXTRA_TUNE_STREAM_URL, reminder.streamUrl)
            putExtra(EXTRA_PROGRAM_TITLE, reminder.programTitle)
            putExtra(EXTRA_START_TIME_MS, reminder.startTimeMs)
        }
        return PendingIntent.getBroadcast(
            context,
            reminder.id.hashCode(),
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }
}
