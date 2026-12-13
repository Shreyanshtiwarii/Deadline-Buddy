import ExpoModulesCore
import UIKit
import UserNotifications

/// JS API for the iOS reminder system. Mirrors `ReminderNative` in src/reminders/types.ts.
///
/// iOS limits worth knowing (also documented in docs/PHASE3_REMINDERS.md):
///  - a notification plays its sound once, for at most 30 s; there is NO continuous ringing and no STOP button;
///  - at most 64 pending local notifications, so only the soonest 60 are scheduled and the rest are re-added
///    each time the app opens;
///  - the app is not woken at delivery time, so nothing can be rescheduled in the background.
public class DeadlineAlarmsModule: Module {
  private var center: UNUserNotificationCenter { UNUserNotificationCenter.current() }

  public func definition() -> ModuleDefinition {
    Name("DeadlineAlarms")

    /// Declarative: `json` is the COMPLETE desired schedule. Identifiers are deterministic, so adding a slot
    /// that already exists replaces it instead of duplicating it.
    AsyncFunction("replaceSchedule") { (json: String) async throws -> Int in
      let all = try JSONDecoder().decode([Reminders.Slot].self, from: Data(json.utf8))
      let nowMs = Date().timeIntervalSince1970 * 1000
      let slots = all.filter { $0.fireAt > nowMs + 1000 }.sorted { $0.fireAt < $1.fireAt }.prefix(Reminders.maxPending)
      let wanted = Set(slots.map { Reminders.identifier(for: $0) })

      Reminders.registerCategories()
      let pending = await self.center.pendingNotificationRequests()
      let stale = pending.map { $0.identifier }.filter { $0.hasPrefix(Reminders.slotPrefix) && !wanted.contains($0) }
      self.center.removePendingNotificationRequests(withIdentifiers: stale)

      let timeSensitive = await self.center.notificationSettings().timeSensitiveSetting == .enabled
      var armed = 0
      for slot in slots {
        guard let trigger = Reminders.trigger(for: slot) else { continue }
        let request = UNNotificationRequest(identifier: Reminders.identifier(for: slot), content: Reminders.content(for: slot, timeSensitive: timeSensitive), trigger: trigger)
        try await self.center.add(request)
        armed += 1
      }
      return armed
    }

    AsyncFunction("cancelForAssignment") { (assignmentId: String) async in
      await Reminders.cancelAll(forAssignment: assignmentId)
    }

    AsyncFunction("cancelAll") { () async in
      self.center.removeAllPendingNotificationRequests()
      self.center.removeAllDeliveredNotifications()
    }

    AsyncFunction("getScheduled") { () async -> String in
      let pending = await self.center.pendingNotificationRequests()
      let items: [[String: Any]] = pending.compactMap { r in
        guard r.identifier.hasPrefix(Reminders.slotPrefix), let t = r.trigger as? UNCalendarNotificationTrigger, let next = t.nextTriggerDate() else { return nil }
        return ["id": r.identifier, "assignmentId": r.content.userInfo["assignmentId"] as? String ?? "", "title": r.content.title, "fireAt": next.timeIntervalSince1970 * 1000]
      }
      let data = (try? JSONSerialization.data(withJSONObject: items)) ?? Data("[]".utf8)
      return String(data: data, encoding: .utf8) ?? "[]"
    }

    AsyncFunction("getPermissionStatus") { () async -> [String: Any] in
      let s = await self.center.notificationSettings()
      let status: String
      switch s.authorizationStatus {
      case .authorized, .provisional, .ephemeral: status = "granted"
      case .denied: status = "denied"
      default: status = "undetermined"
      }
      return [
        "platform": "ios",
        "notifications": status,
        "exactAlarm": NSNull(),
        "fullScreenIntent": NSNull(),
        "batteryOptimizationIgnored": NSNull(),
        "sound": s.soundSetting == .enabled,
        "timeSensitive": s.timeSensitiveSetting == .enabled,
        "ringing": false,
      ]
    }

    AsyncFunction("requestNotificationPermission") { () async throws -> Bool in
      // No .criticalAlert: that needs a special Apple entitlement. Time Sensitive is a capability, not a prompt option.
      try await self.center.requestAuthorization(options: [.alert, .sound, .badge])
    }

    // Android-only concepts: nothing to open on iOS except the app's notification settings.
    AsyncFunction("openExactAlarmSettings") { () async in }
    AsyncFunction("openFullScreenIntentSettings") { () async in }
    AsyncFunction("openBatterySettings") { () async in }
    AsyncFunction("openNotificationSettings") { () async in
      await MainActor.run {
        if let url = URL(string: UIApplication.openNotificationSettingsURLString) { UIApplication.shared.open(url) }
      }
    }

    /// "Missed" on iOS = delivered to the Notification Center but not opened yet (the user never saw / acted on it).
    AsyncFunction("recoverMissed") { () async -> String in
      let delivered = await self.center.deliveredNotifications()
      let items: [[String: Any]] = delivered.compactMap { n in
        let id = n.request.identifier
        guard id.hasPrefix(Reminders.slotPrefix) else { return nil }
        let info = n.request.content.userInfo
        return ["slotId": info["slotId"] as? String ?? id, "assignmentId": info["assignmentId"] as? String ?? "", "title": n.request.content.title, "fireAt": n.date.timeIntervalSince1970 * 1000]
      }
      let data = (try? JSONSerialization.data(withJSONObject: items)) ?? Data("[]".utf8)
      return String(data: data, encoding: .utf8) ?? "[]"
    }

    AsyncFunction("acknowledgeMissed") { (slotIds: [String]) async in
      self.center.removeDeliveredNotifications(withIdentifiers: slotIds.map { Reminders.slotPrefix + $0 })
    }

    AsyncFunction("consumePendingActions") { () -> String in
      let data = (try? JSONEncoder().encode(Reminders.drainActions())) ?? Data("[]".utf8)
      return String(data: data, encoding: .utf8) ?? "[]"
    }

    // iOS cannot stop a notification sound that is already playing, and nothing rings continuously.
    AsyncFunction("stopRinging") { () async in }

    /// Alarm screen "Snooze": one extra notification for this assignment in `minutes`.
    AsyncFunction("snooze") { (assignmentId: String, title: String, subject: String, dueAt: Double, minutes: Int) async throws in
      let slot = Reminders.Slot(id: "snooze", assignmentId: assignmentId, title: title, subject: subject, fireAt: 0, localDate: "", hour: 0, minute: 0, dueAt: dueAt, kind: "upcoming")
      let trigger = UNTimeIntervalNotificationTrigger(timeInterval: TimeInterval(max(1, minutes) * 60), repeats: false)
      let id = "\(Reminders.snoozePrefix)\(assignmentId).\(Int(Date().timeIntervalSince1970))"
      try await self.center.add(UNNotificationRequest(identifier: id, content: Reminders.content(for: slot, timeSensitive: false), trigger: trigger))
    }

    AsyncFunction("scheduleTest") { (seconds: Int) async throws in
      let c = UNMutableNotificationContent()
      c.title = "Test reminder"
      c.body = "Deadline Buddy · this is how a reminder will sound"
      c.sound = UNNotificationSound(named: UNNotificationSoundName(rawValue: Reminders.soundName))
      c.categoryIdentifier = Reminders.category
      c.userInfo = ["assignmentId": "__test"]
      let trigger = UNTimeIntervalNotificationTrigger(timeInterval: TimeInterval(max(1, seconds)), repeats: false)
      try await self.center.add(UNNotificationRequest(identifier: "\(Reminders.testPrefix)\(Int(Date().timeIntervalSince1970))", content: c, trigger: trigger))
    }
  }
}
