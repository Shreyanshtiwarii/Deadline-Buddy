package expo.modules.deadlinealarms

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build

object AlarmScheduler {
  const val ACTION_FIRE = "expo.modules.deadlinealarms.FIRE"
  const val EXTRA_SLOT_ID = "slotId"

  /** A slot that is only this late at restore time is fired right away instead of being reported as missed. */
  const val LATE_FIRE_MS = 2 * 60_000L
  /** Slots older than this at restore time are dropped silently. */
  const val MISSED_WINDOW_MS = 24L * 3_600_000L

  private fun alarmManager(ctx: Context) = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager

  fun canScheduleExact(ctx: Context): Boolean =
    Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarmManager(ctx).canScheduleExactAlarms()

  /**
   * One PendingIntent per slot, identified by its data URI (deadlinealarm://slot/<id>). Re-arming the same
   * slot replaces the existing alarm, so duplicates are impossible by construction.
   */
  private fun pendingIntent(ctx: Context, slotId: String, create: Boolean): PendingIntent? {
    val intent = Intent(ctx, AlarmReceiver::class.java)
      .setAction(ACTION_FIRE)
      .setData(Uri.parse("deadlinealarm://slot/" + Uri.encode(slotId)))
      .putExtra(EXTRA_SLOT_ID, slotId)
    val flags = PendingIntent.FLAG_IMMUTABLE or (if (create) PendingIntent.FLAG_UPDATE_CURRENT else PendingIntent.FLAG_NO_CREATE)
    return PendingIntent.getBroadcast(ctx, 0, intent, flags)
  }

  fun arm(ctx: Context, slot: Slot) {
    val am = alarmManager(ctx)
    val pi = pendingIntent(ctx, slot.id, create = true)!!
    if (canScheduleExact(ctx)) {
      // setAlarmClock: exact, exempt from Doze throttling, and may start the foreground service from the background.
      val open = PendingIntent.getActivity(ctx, 0, Notifications.launchIntent(ctx, null), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
      am.setAlarmClock(AlarmManager.AlarmClockInfo(slot.fireAt, open), pi)
    } else {
      // No "Alarms & reminders" access: best effort. The system may delay this by minutes in Doze.
      am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, slot.fireAt, pi)
    }
  }

  fun cancel(ctx: Context, slotId: String) {
    pendingIntent(ctx, slotId, create = false)?.let {
      alarmManager(ctx).cancel(it)
      it.cancel()
    }
  }

  /**
   * Re-arms everything from the persisted store. Used after reboot, app update, clock / time-zone change
   * and when exact-alarm access is granted. Idempotent.
   *
   * @return slots that should have fired while the device was off / the app was killed (now MISSED).
   */
  fun restoreAll(ctx: Context, now: Long = System.currentTimeMillis()): List<Slot> {
    val missed = mutableListOf<Slot>()
    AlarmStore.edit(ctx) { list ->
      val it = list.iterator()
      while (it.hasNext()) {
        val s = it.next()
        if (s.state != SlotState.SCHEDULED) continue
        if (s.isEphemeral && s.fireAt <= now - LATE_FIRE_MS) {
          cancel(ctx, s.id)
          it.remove()
          continue
        }
        s.fireAt = s.recomputeFireAt() // wall-clock 8:00 PM in the zone the device is in now
        when {
          s.fireAt > now - LATE_FIRE_MS -> arm(ctx, s) // past-but-recent times fire immediately
          now - s.fireAt <= MISSED_WINDOW_MS -> {
            cancel(ctx, s.id)
            s.state = SlotState.MISSED
            s.stateAt = now
            missed += s
          }
          else -> {
            cancel(ctx, s.id)
            it.remove()
          }
        }
      }
    }
    AlarmStore.prune(ctx, now)
    return missed
  }
}
