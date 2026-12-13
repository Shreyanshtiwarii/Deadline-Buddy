package expo.modules.deadlinealarms

import android.content.Context
import org.json.JSONArray

/**
 * Durable copy of the schedule (SharedPreferences). AlarmManager forgets everything on reboot, so this is
 * what [BootReceiver] re-arms from – no JavaScript needed. It also records each slot's state so a slot
 * that already rang (or was silenced with STOP) is never fired twice.
 */
object AlarmStore {
  private const val PREFS = "deadline_alarms_store"
  private const val KEY = "slots"
  private const val KEEP_FINISHED_MS = 48L * 3_600_000L
  private val lock = Any()

  private fun prefs(ctx: Context) = ctx.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  fun all(ctx: Context): List<Slot> = synchronized(lock) { read(ctx) }

  fun get(ctx: Context, id: String): Slot? = synchronized(lock) { read(ctx).firstOrNull { it.id == id } }

  /** Atomically read-modify-write. */
  fun edit(ctx: Context, block: (MutableList<Slot>) -> Unit) = synchronized(lock) {
    val list = read(ctx).toMutableList()
    block(list)
    write(ctx, list)
  }

  fun setState(ctx: Context, id: String, state: SlotState, now: Long = System.currentTimeMillis()) = edit(ctx) { list ->
    list.firstOrNull { it.id == id }?.let { it.state = state; it.stateAt = now }
  }

  /** Drops finished slots older than 48 h so the store cannot grow forever. */
  fun prune(ctx: Context, now: Long = System.currentTimeMillis()) = edit(ctx) { list ->
    list.removeAll { it.state != SlotState.SCHEDULED && it.state != SlotState.MISSED && now - it.stateAt > KEEP_FINISHED_MS }
  }

  private fun read(ctx: Context): List<Slot> {
    val raw = prefs(ctx).getString(KEY, null) ?: return emptyList()
    return try {
      val arr = JSONArray(raw)
      (0 until arr.length()).map { Slot.fromJson(arr.getJSONObject(it)) }
    } catch (e: Exception) {
      emptyList() // corrupt store: start clean, JS reconciles on next launch
    }
  }

  private fun write(ctx: Context, list: List<Slot>) {
    val arr = JSONArray()
    list.forEach { arr.put(it.toJson()) }
    prefs(ctx).edit().putString(KEY, arr.toString()).commit()
  }
}
