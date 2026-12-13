package expo.modules.deadlinealarms

import org.json.JSONObject
import java.util.Calendar
import java.util.TimeZone

enum class SlotState { SCHEDULED, FIRED, SILENCED, MISSED }

/**
 * One reminder for one assignment on one local day. Mirrors `ReminderSlot` in src/reminders/types.ts.
 *
 * [localDate] + [hour] + [minute] are the source of truth; [fireAt] is derived from them for the
 * device's current time zone and is recomputed after a reboot or time-zone change.
 */
data class Slot(
  val id: String,
  val assignmentId: String,
  val title: String,
  val subject: String,
  var fireAt: Long,
  val localDate: String,
  val hour: Int,
  val minute: Int,
  val dueAt: Long,
  val kind: String,
  var state: SlotState = SlotState.SCHEDULED,
  var stateAt: Long = 0L,
) {
  val isTest: Boolean get() = id.startsWith(TEST_PREFIX)
  /** Test and snooze alarms live outside the declarative schedule: replaceSchedule never touches them. */
  val isEphemeral: Boolean get() = isTest || id.startsWith(SNOOZE_PREFIX)

  /** Epoch ms of localDate hour:minute in the zone the device is in *now* (test slots keep their epoch). */
  fun recomputeFireAt(zone: TimeZone = TimeZone.getDefault()): Long {
    if (isEphemeral) return fireAt
    val p = localDate.split("-")
    val c = Calendar.getInstance(zone)
    c.clear()
    c.set(p[0].toInt(), p[1].toInt() - 1, p[2].toInt(), hour, minute, 0)
    return c.timeInMillis
  }

  fun toJson(): JSONObject = JSONObject()
    .put("id", id).put("assignmentId", assignmentId).put("title", title).put("subject", subject)
    .put("fireAt", fireAt).put("localDate", localDate).put("hour", hour).put("minute", minute)
    .put("dueAt", dueAt).put("kind", kind).put("state", state.name).put("stateAt", stateAt)

  companion object {
    const val TEST_PREFIX = "__test@"
    const val SNOOZE_PREFIX = "__snooze@"

    fun fromJson(o: JSONObject): Slot = Slot(
      id = o.getString("id"),
      assignmentId = o.getString("assignmentId"),
      title = o.optString("title"),
      subject = o.optString("subject"),
      fireAt = o.getLong("fireAt"),
      localDate = o.optString("localDate", ""),
      hour = o.optInt("hour"),
      minute = o.optInt("minute"),
      dueAt = o.optLong("dueAt"),
      kind = o.optString("kind", "upcoming"),
      state = runCatching { SlotState.valueOf(o.optString("state", "SCHEDULED")) }.getOrDefault(SlotState.SCHEDULED),
      stateAt = o.optLong("stateAt", 0L),
    )
  }
}
