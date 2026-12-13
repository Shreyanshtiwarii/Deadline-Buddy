package expo.modules.deadlinealarms

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Receives the AlarmManager broadcast for one slot and starts the ringing service. */
class AlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != AlarmScheduler.ACTION_FIRE) return
    val id = intent.getStringExtra(AlarmScheduler.EXTRA_SLOT_ID) ?: return
    // Cancelled or already handled (completed assignment, duplicate delivery, STOP pressed): do nothing.
    val slot = AlarmStore.get(context, id) ?: return
    if (slot.state != SlotState.SCHEDULED) return
    AlarmStore.setState(context, id, SlotState.FIRED)
    AlarmService.start(context, slot)
  }
}
