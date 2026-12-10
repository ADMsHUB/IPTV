package com.example.epg

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class EpgReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        if (intent == null) return
        val reminderId = intent.getStringExtra(EpgReminderScheduler.EXTRA_REMINDER_ID).orEmpty()
        val channelId = intent.getStringExtra(EpgReminderScheduler.EXTRA_TUNE_CHANNEL_ID).orEmpty()
        val channelName = intent.getStringExtra(EpgReminderScheduler.EXTRA_TUNE_CHANNEL_NAME).orEmpty()
        val streamUrl = intent.getStringExtra(EpgReminderScheduler.EXTRA_TUNE_STREAM_URL).orEmpty()
        val programTitle = intent.getStringExtra(EpgReminderScheduler.EXTRA_PROGRAM_TITLE).orEmpty()
        val startTimeMs = intent.getLongExtra(EpgReminderScheduler.EXTRA_START_TIME_MS, 0L)

        if (programTitle.isBlank() && channelName.isBlank()) return
        EpgReminderScheduler.postReminderNotification(
            context = context,
            reminderId = reminderId,
            channelId = channelId,
            channelName = channelName,
            streamUrl = streamUrl,
            programTitle = programTitle,
            startTimeMs = startTimeMs
        )
    }
}
