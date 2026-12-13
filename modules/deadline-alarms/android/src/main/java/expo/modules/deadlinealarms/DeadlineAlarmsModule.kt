package expo.modules.deadlinealarms

import android.Manifest
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONArray
import org.json.JSONObject

/**
 * JS API for the Android alarm system. All functions are idempotent and safe to call repeatedly.
 * Mirrors `ReminderNative` in src/reminders/types.ts.
 */
class DeadlineAlarmsModule : Module() {
  private val ctx: Context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("DeadlineAlarms")

    /**
     * Declarative: the JSON array is the COMPLETE desired schedule. Slots not in it are cancelled, new ones are
     * armed, unchanged ones are re-armed in place (same PendingIntent → no duplicates). Slots that already
     * rang / were silenced keep their state, so they cannot ring twice.
     */
    AsyncFunction("replaceSchedule") { json: String ->
      val c = ctx
      val incoming = JSONArray(json).let { a -> (0 until a.length()).map { Slot.fromJson(a.getJSONObject(it)) } }
      val keep = incoming.map { it.id }.toSet()
      AlarmStore.edit(c) { list ->
        val byId = list.associateBy { it.id }
        // 1. cancel what is no longer wanted (completed / deleted / deadline moved / reminders turned off)
        val it = list.iterator()
        while (it.hasNext()) {
          val old = it.next()
          if (old.isEphemeral || old.id in keep) continue
          if (old.state == SlotState.SCHEDULED) {
            AlarmScheduler.cancel(c, old.id)
            it.remove()
          }
        }
        // 2. add / update
        for (n in incoming) {
          val old = byId[n.id]
          if (old != null && old.state != SlotState.SCHEDULED && old.fireAt == n.fireAt) continue // already rang / silenced today
          n.state = SlotState.SCHEDULED
          list.removeAll { x -> x.id == n.id }
          list.add(n)
          AlarmScheduler.arm(c, n)
        }
      }
      AlarmStore.prune(c)
      AlarmStore.all(c).count { it.state == SlotState.SCHEDULED && !it.isEphemeral }
    }

    /** Completed / deleted assignment: cancel every pending alarm for it and silence it if it is ringing. */
    AsyncFunction("cancelForAssignment") { assignmentId: String ->
      val c = ctx
      AlarmStore.edit(c) { list ->
        val it = list.iterator()
        while (it.hasNext()) {
          val s = it.next()
          if (s.assignmentId == assignmentId) {
            AlarmScheduler.cancel(c, s.id)
            Notifications.cancelFor(c, s.id)
            it.remove()
          }
        }
      }
      AlarmService.dropAssignmentFromApp(assignmentId)
    }

    AsyncFunction("cancelAll") {
      val c = ctx
      AlarmStore.all(c).forEach { AlarmScheduler.cancel(c, it.id) }
      AlarmStore.edit(c) { it.clear() }
      AlarmService.stopFromApp()
    }

    AsyncFunction("getScheduled") {
      val arr = JSONArray()
      AlarmStore.all(ctx).filter { it.state == SlotState.SCHEDULED }.sortedBy { it.fireAt }.forEach { arr.put(it.toJson()) }
      arr.toString()
    }

    AsyncFunction("getPermissionStatus") {
      val c = ctx
      val nm = NotificationManagerCompat.from(c)
      val notifGranted = nm.areNotificationsEnabled() &&
        (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
          ContextCompat.checkSelfPermission(c, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED)
      val pm = c.getSystemService(Context.POWER_SERVICE) as PowerManager
      mapOf(
        "platform" to "android",
        "notifications" to (if (notifGranted) "granted" else "denied"),
        "exactAlarm" to AlarmScheduler.canScheduleExact(c),
        "fullScreenIntent" to (Build.VERSION.SDK_INT < 34 || c.getSystemService(NotificationManager::class.java).canUseFullScreenIntent()),
        "batteryOptimizationIgnored" to pm.isIgnoringBatteryOptimizations(c.packageName),
        "sound" to null,
        "timeSensitive" to null,
        "ringing" to AlarmService.isRinging,
      )
    }

    // The Android 13+ runtime prompt is shown from JS (PermissionsAndroid); this only exists for API parity with iOS.
    AsyncFunction("requestNotificationPermission") { NotificationManagerCompat.from(ctx).areNotificationsEnabled() }

    AsyncFunction("openExactAlarmSettings") {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) startSettings(Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, pkgUri())) else openAppDetails()
    }
    AsyncFunction("openFullScreenIntentSettings") {
      if (Build.VERSION.SDK_INT >= 34) startSettings(Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, pkgUri())) else openAppDetails()
    }
    // The list screen needs no special permission (REQUEST_IGNORE_BATTERY_OPTIMIZATIONS is restricted on Google Play).
    AsyncFunction("openBatterySettings") { startSettings(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)) }
    AsyncFunction("openNotificationSettings") {
      startSettings(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, ctx.packageName))
    }

    /**
     * Missed-alarm recovery. Returns slots that should already have rung but did not: alarms the OS dropped
     * (force-stop, battery killer), the 30-minute safety timeout, or a reboot. Call before replaceSchedule.
     */
    AsyncFunction("recoverMissed") {
      val c = ctx
      val now = System.currentTimeMillis()
      AlarmStore.edit(c) { list ->
        for (s in list) {
          if (s.isEphemeral || s.state != SlotState.SCHEDULED) continue
          if (s.fireAt < now - AlarmScheduler.LATE_FIRE_MS && now - s.fireAt <= AlarmScheduler.MISSED_WINDOW_MS) {
            AlarmScheduler.cancel(c, s.id)
            s.state = SlotState.MISSED
            s.stateAt = now
          }
        }
      }
      val arr = JSONArray()
      AlarmStore.all(c).filter { it.state == SlotState.MISSED }.forEach {
        arr.put(JSONObject().put("slotId", it.id).put("assignmentId", it.assignmentId).put("title", it.title).put("fireAt", it.fireAt))
      }
      arr.toString()
    }

    AsyncFunction("acknowledgeMissed") { ids: List<String> ->
      AlarmStore.edit(ctx) { list -> list.removeAll { it.id in ids && it.state == SlotState.MISSED } }
    }

    AsyncFunction("consumePendingActions") { "[]" } // iOS only (actions taken on notifications while the app was closed)

    AsyncFunction("stopRinging") { AlarmService.stopFromApp() }

    /** Alarm screen "Snooze": one extra ring for this assignment in [minutes]. Cancelled with the assignment. */
    AsyncFunction("snooze") { assignmentId: String, title: String, subject: String, dueAt: Double, minutes: Int ->
      val c = ctx
      val at = System.currentTimeMillis() + maxOf(1, minutes) * 60_000L
      val slot = Slot(
        id = Slot.SNOOZE_PREFIX + assignmentId + "@" + at, assignmentId = assignmentId, title = title, subject = subject,
        fireAt = at, localDate = "", hour = 0, minute = 0, dueAt = dueAt.toLong(), kind = "upcoming",
      )
      AlarmStore.edit(c) { it.add(slot) }
      AlarmScheduler.arm(c, slot)
      AlarmService.stopFromApp()
    }

    /** A one-off alarm for manual testing; it never touches the real schedule. */
    AsyncFunction("scheduleTest") { seconds: Int ->
      val c = ctx
      val at = System.currentTimeMillis() + maxOf(1, seconds) * 1000L
      val slot = Slot(
        id = Slot.TEST_PREFIX + at, assignmentId = "__test", title = "Test alarm", subject = "Deadline Buddy",
        fireAt = at, localDate = "", hour = 0, minute = 0, dueAt = at, kind = "upcoming",
      )
      AlarmStore.edit(c) { it.add(slot) }
      AlarmScheduler.arm(c, slot)
    }
  }

  private fun pkgUri(): Uri = Uri.parse("package:${ctx.packageName}")

  private fun openAppDetails() = startSettings(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkgUri()))

  private fun startSettings(intent: Intent) {
    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    try {
      ctx.startActivity(intent)
    } catch (e: Exception) {
      ctx.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkgUri()).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }
  }
}
