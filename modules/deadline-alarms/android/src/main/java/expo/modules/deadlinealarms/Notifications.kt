package expo.modules.deadlinealarms

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

object Notifications {
  const val CHANNEL_ALARM = "deadline_alarm"
  const val CHANNEL_FALLBACK = "deadline_alarm_fallback"
  const val CHANNEL_MISSED = "deadline_missed"
  /** Must match `scheme` in app.json. */
  private const val SCHEME = "deadlinebuddy"

  fun ensureChannels(ctx: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val nm = ctx.getSystemService(NotificationManager::class.java)
    // Ringing is done by MediaPlayer in AlarmService, so this channel itself is silent.
    nm.createNotificationChannel(
      NotificationChannel(CHANNEL_ALARM, "Deadline alarms", NotificationManager.IMPORTANCE_HIGH).apply {
        description = "Shown while a deadline alarm is ringing"
        setSound(null, null)
        enableVibration(false)
        lockscreenVisibility = android.app.Notification.VISIBILITY_PUBLIC
      },
    )
    // Used only if the foreground service cannot start: the system plays the alarm sound once.
    nm.createNotificationChannel(
      NotificationChannel(CHANNEL_FALLBACK, "Deadline alarms (backup)", NotificationManager.IMPORTANCE_HIGH).apply {
        description = "Used when the ringing service is not allowed to start"
        setSound(
          RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM),
          AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build(),
        )
        enableVibration(true)
        lockscreenVisibility = android.app.Notification.VISIBILITY_PUBLIC
      },
    )
    nm.createNotificationChannel(
      NotificationChannel(CHANNEL_MISSED, "Missed reminders", NotificationManager.IMPORTANCE_DEFAULT).apply {
        description = "Reminders that could not ring because the phone was off or the app was stopped"
      },
    )
  }

  /** Intent that opens the app on a route via the expo-router deep link (deadlinebuddy://<path>). */
  fun launchIntent(ctx: Context, path: String?): Intent {
    val i = if (path != null) Intent(Intent.ACTION_VIEW, Uri.parse("$SCHEME://$path")).setPackage(ctx.packageName)
    else ctx.packageManager.getLaunchIntentForPackage(ctx.packageName) ?: Intent()
    return i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
  }

  private fun activityPi(ctx: Context, code: Int, path: String?) =
    PendingIntent.getActivity(ctx, code, launchIntent(ctx, path), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

  fun bodyFor(slot: Slot): String {
    val due = SimpleDateFormat("EEE h:mm a", Locale.getDefault()).format(Date(slot.dueAt))
    val subject = if (slot.subject.isNotBlank()) "${slot.subject} · " else ""
    return if (slot.kind == "overdue") "${subject}Overdue since $due" else "${subject}Due $due"
  }

  /** The ongoing notification AlarmService shows while ringing. */
  fun ringing(ctx: Context, slots: List<Slot>, stopIntent: PendingIntent): android.app.Notification {
    ensureChannels(ctx)
    val first = slots.first()
    val title = if (slots.size == 1) first.title else "${slots.size} assignment reminders"
    val text = if (slots.size == 1) bodyFor(first) else slots.joinToString(", ") { it.title }
    val enc = Uri.encode(first.assignmentId)
    return NotificationCompat.Builder(ctx, CHANNEL_ALARM)
      .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
      .setContentTitle(title)
      .setContentText(text)
      .setStyle(NotificationCompat.BigTextStyle().bigText(text))
      .setCategory(NotificationCompat.CATEGORY_ALARM)
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setOngoing(true)
      .setAutoCancel(false)
      .setOnlyAlertOnce(true)
      .setContentIntent(activityPi(ctx, 10, "assignment/$enc"))
      .setFullScreenIntent(activityPi(ctx, 11, "alarm?id=$enc"), true)
      .addAction(0, "STOP", stopIntent)
      .build()
  }

  private fun idFor(slotId: String) = 20_000 + (slotId.hashCode() and 0x0FFFFFFF) % 100_000

  /** Backup when the foreground service cannot be started (e.g. exact-alarm access missing on Android 12+). */
  fun fallback(ctx: Context, slot: Slot) {
    ensureChannels(ctx)
    val n = NotificationCompat.Builder(ctx, CHANNEL_FALLBACK)
      .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
      .setContentTitle(slot.title)
      .setContentText(bodyFor(slot))
      .setCategory(NotificationCompat.CATEGORY_ALARM)
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setAutoCancel(true)
      .setContentIntent(activityPi(ctx, 12, "assignment/${Uri.encode(slot.assignmentId)}"))
      .build()
    ctx.getSystemService(NotificationManager::class.java).notify(idFor(slot.id), n)
  }

  /** "You missed a reminder" – quiet, no sound loop. */
  fun missed(ctx: Context, slots: List<Slot>) {
    if (slots.isEmpty()) return
    ensureChannels(ctx)
    val first = slots.first()
    val title = if (slots.size == 1) "Missed reminder: ${first.title}" else "${slots.size} missed reminders"
    val text = if (slots.size == 1) bodyFor(first) else slots.joinToString(", ") { it.title }
    val n = NotificationCompat.Builder(ctx, CHANNEL_MISSED)
      .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
      .setContentTitle(title)
      .setContentText(text)
      .setAutoCancel(true)
      .setContentIntent(activityPi(ctx, 13, "assignment/${Uri.encode(first.assignmentId)}"))
      .build()
    ctx.getSystemService(NotificationManager::class.java).notify(30_000, n)
  }

  fun cancelFor(ctx: Context, slotId: String) = ctx.getSystemService(NotificationManager::class.java).cancel(idFor(slotId))
}
