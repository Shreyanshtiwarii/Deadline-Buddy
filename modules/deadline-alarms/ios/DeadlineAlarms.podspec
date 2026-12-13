Pod::Spec.new do |s|
  s.name           = 'DeadlineAlarms'
  s.version        = '1.0.0'
  s.summary        = 'Local deadline reminders for Deadline Buddy (UNUserNotificationCenter).'
  s.description    = 'Schedules daily local notifications with a custom sound and actions.'
  s.license        = 'MIT'
  s.author         = 'Deadline Buddy'
  s.homepage       = 'https://example.invalid'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = '**/*.{h,m,swift}'
  # Copied into the app's main bundle, which is where UNNotificationSound(named:) looks for custom sounds.
  s.resources = 'Resources/*.wav'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
