import Foundation
import UserNotifications

/// Shared constants + helpers for the iOS reminder implementation.
enum Reminders {
  static let slotPrefix = "db.slot."
  static let snoozePrefix = "db.snooze."
  static let testPrefix = "db.test."
  static let category = "DEADLINE_REMINDER"
  static let actionComplete = "DB_COMPLETE"
  static let actionSnooze = "DB_SNOOZE"
  static let soundName = "deadline_alarm.wav"
  /// iOS keeps at most 64 pending local notifications per app; stay below it (snoozes / tests need headroom).
  static let maxPending = 60
  static let snoozeSeconds: TimeInterval = 3600

  struct Slot: Codable {
    let id: String
    let assignmentId: String
    let title: String
    let subject: String
    let fireAt: Double      // epoch ms
    let localDate: String   // "YYYY-MM-DD"
    let hour: Int
    let minute: Int
    let dueAt: Double
    let kind: String        // "upcoming" | "overdue"
  }

  struct PendingAction: Codable {
    let type: String        // "complete" | "open"
    let assignmentId: String
    let at: Double
  }

  static func identifier(for slot: Slot) -> String { slotPrefix + slot.id }

  static func registerCategories() {
    let complete = UNNotificationAction(identifier: actionComplete, title: "Mark Done", options: [])
    let snooze = UNNotificationAction(identifier: actionSnooze, title: "Snooze 1 hour", options: [])
    let cat = UNNotificationCategory(identifier: category, actions: [complete, snooze], intentIdentifiers: [], options: [])
    UNUserNotificationCenter.current().setNotificationCategories([cat])
  }

  static func content(for slot: Slot, timeSensitive: Bool) -> UNMutableNotificationContent {
    let c = UNMutableNotificationContent()
    let due = Date(timeIntervalSince1970: slot.dueAt / 1000)
    let f = DateFormatter()
    f.locale = Locale.current
    f.setLocalizedDateFormatFromTemplate("EEEjmm")
    let subject = slot.subject.isEmpty ? "" : "\(slot.subject) · "
    c.title = slot.kind == "overdue" ? "Overdue: \(slot.title)" : slot.title
    c.body = slot.kind == "overdue" ? "\(subject)Was due \(f.string(from: due))" : "\(subject)Due \(f.string(from: due))"
    // Plays once, up to 30 s. iOS has no API for ringing until the user acts.
    c.sound = UNNotificationSound(named: UNNotificationSoundName(rawValue: soundName))
    c.categoryIdentifier = category
    c.threadIdentifier = slot.assignmentId
    c.userInfo = ["assignmentId": slot.assignmentId, "slotId": slot.id]
    c.interruptionLevel = timeSensitive ? .timeSensitive : .active
    return c
  }

  /// A calendar trigger WITHOUT a fixed time zone: iOS fires it at that wall-clock time in whatever
  /// zone the device is in when the time comes, so travelling / DST need no rescheduling.
  static func trigger(for slot: Slot) -> UNCalendarNotificationTrigger? {
    let p = slot.localDate.split(separator: "-").compactMap { Int($0) }
    guard p.count == 3 else { return nil }
    var d = DateComponents()
    d.year = p[0]; d.month = p[1]; d.day = p[2]; d.hour = slot.hour; d.minute = slot.minute; d.second = 0
    return UNCalendarNotificationTrigger(dateMatching: d, repeats: false)
  }

  // MARK: pending actions taken while the app was not running (drained by JS on next launch)

  private static let actionsKey = "deadlinealarms.pendingActions"
  private static let queue = DispatchQueue(label: "deadlinealarms.actions")

  static func enqueue(_ action: PendingAction) {
    queue.sync {
      var list = loadActions()
      list.append(action)
      if let data = try? JSONEncoder().encode(list) { UserDefaults.standard.set(data, forKey: actionsKey) }
    }
  }

  static func drainActions() -> [PendingAction] {
    queue.sync {
      let list = loadActions()
      UserDefaults.standard.removeObject(forKey: actionsKey)
      return list
    }
  }

  private static func loadActions() -> [PendingAction] {
    guard let data = UserDefaults.standard.data(forKey: actionsKey) else { return [] }
    return (try? JSONDecoder().decode([PendingAction].self, from: data)) ?? []
  }

  /// Removes every pending + delivered notification (slots AND snoozes) that belongs to an assignment.
  static func cancelAll(forAssignment id: String) async {
    let center = UNUserNotificationCenter.current()
    let pending = await center.pendingNotificationRequests()
    center.removePendingNotificationRequests(withIdentifiers: pending.filter { ($0.content.userInfo["assignmentId"] as? String) == id }.map { $0.identifier })
    let delivered = await center.deliveredNotifications()
    center.removeDeliveredNotifications(withIdentifiers: delivered.filter { ($0.request.content.userInfo["assignmentId"] as? String) == id }.map { $0.request.identifier })
  }
}
