import ExpoModulesCore
import UIKit
import UserNotifications

/// Installs the notification delegate at launch – required so that actions tapped on a notification are delivered
/// even when the app had been terminated. (Do not also install expo-notifications: it would replace this delegate.)
public class DeadlineAlarmsAppDelegate: ExpoAppDelegateSubscriber {
  public func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
    UNUserNotificationCenter.current().delegate = ReminderNotificationDelegate.shared
    Reminders.registerCategories()
    return true
  }
}

final class ReminderNotificationDelegate: NSObject, UNUserNotificationCenterDelegate {
  static let shared = ReminderNotificationDelegate()

  /// App is in the foreground: still show the banner and play the sound.
  func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification) async -> UNNotificationPresentationOptions {
    [.banner, .list, .sound]
  }

  func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse) async {
    let info = response.notification.request.content.userInfo
    guard let assignmentId = info["assignmentId"] as? String else { return }
    let now = Date().timeIntervalSince1970 * 1000

    switch response.actionIdentifier {
    case Reminders.actionComplete:
      // Stop every future reminder immediately (works with the app closed), and let JS write the DB on next launch.
      await Reminders.cancelAll(forAssignment: assignmentId)
      Reminders.enqueue(.init(type: "complete", assignmentId: assignmentId, at: now))

    case Reminders.actionSnooze:
      let content = response.notification.request.content.mutableCopy() as! UNMutableNotificationContent
      let trigger = UNTimeIntervalNotificationTrigger(timeInterval: Reminders.snoozeSeconds, repeats: false)
      let id = "\(Reminders.snoozePrefix)\(assignmentId).\(Int(now))"
      try? await center.add(UNNotificationRequest(identifier: id, content: content, trigger: trigger))

    case UNNotificationDefaultActionIdentifier:
      Reminders.enqueue(.init(type: "open", assignmentId: assignmentId, at: now))

    default:
      break
    }
  }
}
