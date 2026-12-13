package expo.modules.deadlinealarms

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Restores the schedule from [AlarmStore] after the device restarts or the clock / time zone / app
 * version / exact-alarm access changes. Runs without the app or JavaScript.
 */
class BootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val action = intent.action ?: return
    if (action !in HANDLED) return
    val missed = AlarmScheduler.restoreAll(context)
    // Phone was off at 8 PM: tell the user quietly rather than ringing at an unexpected time.
    Notifications.missed(context, missed)
  }

  private companion object {
    val HANDLED = setOf(
      Intent.ACTION_BOOT_COMPLETED,
      Intent.ACTION_MY_PACKAGE_REPLACED,
      Intent.ACTION_TIME_CHANGED,
      Intent.ACTION_TIMEZONE_CHANGED,
      "android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED",
    )
  }
}
