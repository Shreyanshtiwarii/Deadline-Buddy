package expo.modules.deadlinealarms

import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import androidx.core.content.ContextCompat

/**
 * Foreground service that rings (looping MediaPlayer on the ALARM stream + vibration) until the user
 * presses STOP. STOP silences only the alarms that are ringing now: future slots stay armed.
 *
 * Several slots firing together (e.g. three assignments at 8:00 PM) share one ringing session / notification.
 */
class AlarmService : Service() {
  private val main = Handler(Looper.getMainLooper())
  private val active = LinkedHashMap<String, Slot>()
  private var player: MediaPlayer? = null
  private var focusRequest: AudioFocusRequest? = null
  private var wakeLock: PowerManager.WakeLock? = null
  private val timeout = Runnable { onTimeout() }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    instance = this
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    when (intent?.action) {
      ACTION_START -> {
        val slot = intent.getStringExtra(AlarmScheduler.EXTRA_SLOT_ID)?.let { AlarmStore.get(this, it) }
        if (slot != null) active[slot.id] = slot
        promoteToForeground() // must happen promptly after startForegroundService()
        if (active.isEmpty()) stopSelf() else startRinging()
      }
      ACTION_STOP -> silenceAll()
      else -> if (active.isEmpty()) stopSelf()
    }
    return START_NOT_STICKY
  }

  // ---------------------------------------------------------------- foreground + notification

  private fun stopPendingIntent(): PendingIntent =
    PendingIntent.getService(this, 1, Intent(this, AlarmService::class.java).setAction(ACTION_STOP), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

  private fun promoteToForeground() {
    val list = if (active.isEmpty()) listOf(Slot("none", "none", "Deadline alarm", "", 0, "", 0, 0, 0, "upcoming")) else active.values.toList()
    val n = Notifications.ringing(this, list, stopPendingIntent())
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK)
    else startForeground(NOTIF_ID, n)
  }

  private fun refreshNotification() {
    if (active.isEmpty()) return
    getSystemService(NotificationManager::class.java).notify(NOTIF_ID, Notifications.ringing(this, active.values.toList(), stopPendingIntent()))
  }

  // ---------------------------------------------------------------- ringing

  private fun startRinging() {
    acquireWakeLock()
    main.removeCallbacks(timeout)
    main.postDelayed(timeout, MAX_RING_MS)
    if (player?.isPlaying == true) return // already ringing: the new slot just joined the session
    try {
      val attrs = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()
      requestFocus(attrs)
      val mp = MediaPlayer()
      mp.setAudioAttributes(attrs)
      resources.openRawResourceFd(R.raw.alarm_beep).use { mp.setDataSource(it.fileDescriptor, it.startOffset, it.length) }
      mp.isLooping = true
      mp.setVolume(1f, 1f)
      mp.prepare()
      mp.start()
      player = mp
    } catch (e: Exception) {
      // Could not play audio: the notification + vibration still alert the user.
    }
    startVibration()
  }

  private fun requestFocus(attrs: AudioAttributes) {
    val am = getSystemService(Context.AUDIO_SERVICE) as AudioManager
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      focusRequest = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_EXCLUSIVE).setAudioAttributes(attrs).build().also { am.requestAudioFocus(it) }
    } else {
      @Suppress("DEPRECATION")
      am.requestAudioFocus(null, AudioManager.STREAM_ALARM, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_EXCLUSIVE)
    }
  }

  private fun abandonFocus() {
    val am = getSystemService(Context.AUDIO_SERVICE) as AudioManager
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) focusRequest?.let { am.abandonAudioFocusRequest(it) }
    focusRequest = null
  }

  private fun vibrator(): Vibrator =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) (getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager).defaultVibrator
    else @Suppress("DEPRECATION") (getSystemService(Context.VIBRATOR_SERVICE) as Vibrator)

  private fun startVibration() {
    val pattern = longArrayOf(0, 600, 400)
    val v = vibrator()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) v.vibrate(VibrationEffect.createWaveform(pattern, 0))
    else @Suppress("DEPRECATION") v.vibrate(pattern, 0)
  }

  private fun acquireWakeLock() {
    if (wakeLock?.isHeld == true) return
    val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
    wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "deadlinebuddy:alarm").apply { acquire(MAX_RING_MS + 60_000L) }
  }

  private fun stopSound() {
    main.removeCallbacks(timeout)
    runCatching { player?.stop() }
    runCatching { player?.release() }
    player = null
    runCatching { vibrator().cancel() }
    abandonFocus()
    if (wakeLock?.isHeld == true) runCatching { wakeLock?.release() }
    wakeLock = null
  }

  private fun finish() {
    stopSound()
    active.clear()
    stopForeground(STOP_FOREGROUND_REMOVE)
    stopSelf()
  }

  // ---------------------------------------------------------------- ending

  /** STOP pressed: silence everything ringing now. Future reminders are untouched. */
  private fun silenceAll() {
    active.keys.forEach { AlarmStore.setState(this, it, SlotState.SILENCED) }
    finish()
  }

  /** Nobody pressed STOP for MAX_RING_MS (phone left alone): stop the noise but leave a visible trace. */
  private fun onTimeout() {
    val slots = active.values.toList()
    slots.forEach { AlarmStore.setState(this, it.id, SlotState.MISSED) }
    finish()
    Notifications.missed(this, slots)
  }

  /** The assignment was completed / deleted while ringing. */
  private fun dropAssignment(assignmentId: String) {
    val ids = active.values.filter { it.assignmentId == assignmentId }.map { it.id }
    ids.forEach { active.remove(it) }
    if (active.isEmpty()) finish() else refreshNotification()
  }

  override fun onDestroy() {
    // Killed by the system while still ringing: remember that these were not acknowledged.
    if (active.isNotEmpty()) active.keys.forEach { AlarmStore.setState(this, it, SlotState.MISSED) }
    stopSound()
    if (instance === this) instance = null
    super.onDestroy()
  }

  companion object {
    const val ACTION_START = "expo.modules.deadlinealarms.START"
    const val ACTION_STOP = "expo.modules.deadlinealarms.STOP"
    private const val NOTIF_ID = 4242
    /** Safety net so a forgotten phone does not beep until the battery dies. */
    const val MAX_RING_MS = 30L * 60_000L

    @Volatile var instance: AlarmService? = null
      private set

    val isRinging: Boolean get() = instance?.player?.isPlaying == true

    fun start(ctx: Context, slot: Slot) {
      val i = Intent(ctx, AlarmService::class.java).setAction(ACTION_START).putExtra(AlarmScheduler.EXTRA_SLOT_ID, slot.id)
      try {
        ContextCompat.startForegroundService(ctx, i)
      } catch (e: Exception) {
        // e.g. ForegroundServiceStartNotAllowedException without exact-alarm access: use a system alarm-sound notification.
        Notifications.fallback(ctx, slot)
      }
    }

    fun stopFromApp() {
      instance?.let { s -> s.main.post { s.silenceAll() } }
    }

    fun dropAssignmentFromApp(assignmentId: String) {
      instance?.let { s -> s.main.post { s.dropAssignment(assignmentId) } }
    }
  }
}
