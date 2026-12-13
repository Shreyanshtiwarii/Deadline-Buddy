/**
 * Centralized product copy and structured data for Deadline Buddy.
 */

export interface NavLinkItem {
  label: string;
  href: string;
}

export interface TrustItem {
  title: string;
  subtitle: string;
  iconName: 'wifi-off' | 'user-x' | 'shield-check' | 'database';
}

export interface FeatureItem {
  title: string;
  description: string;
  iconName:
    | 'bell-ring'
    | 'alarm-clock'
    | 'clock'
    | 'radar'
    | 'calendar-days'
    | 'list-checks'
    | 'hard-drive-download'
    | 'sun-moon';
}

export interface StepItem {
  number: string;
  title: string;
  description: string;
  detail: string;
}

export interface ScreenshotItem {
  id: string;
  title: string;
  caption: string;
  src: string;
  alt: string;
}

export interface InstallStepItem {
  number: number;
  title: string;
  description: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export const NAV_LINKS: NavLinkItem[] = [
  { label: 'Features', href: '#features' },
  { label: 'How it works', href: '#how-it-works' },
  { label: 'Install', href: '#install' },
  { label: 'FAQ', href: '#faq' },
];

export const TRUST_ITEMS: TrustItem[] = [
  {
    title: '100% offline',
    subtitle: 'Works in airplane mode',
    iconName: 'wifi-off',
  },
  {
    title: 'No account needed',
    subtitle: 'Open and start planning',
    iconName: 'user-x',
  },
  {
    title: 'No INTERNET permission',
    subtitle: 'Zero network access in APK',
    iconName: 'shield-check',
  },
  {
    title: 'Data stays on your phone',
    subtitle: 'Stored in a local database',
    iconName: 'database',
  },
];

export const FEATURES: FeatureItem[] = [
  {
    title: 'Smart daily reminders',
    description:
      'Automatically starts reminding you 4 days before every due date and keeps nudging daily until you mark the assignment complete.',
    iconName: 'bell-ring',
  },
  {
    title: 'Real full-screen alarm',
    description:
      'Wakes your screen with Stop, Snooze, and Complete actions — and restores every scheduled alarm automatically after a phone reboot.',
    iconName: 'alarm-clock',
  },
  {
    title: 'Custom Alert Time',
    description:
      'Set one daily Alert Time that fits your routine (defaults to 8:00 PM) so every upcoming deadline lands when you can actually work on it.',
    iconName: 'clock',
  },
  {
    title: 'Dashboard & weekly load radar',
    description:
      'See today’s focus banner, a visual weekly load radar, and a calm pacing insight that flags busy days before they sneak up.',
    iconName: 'radar',
  },
  {
    title: 'Calendar month view',
    description:
      'Scan the entire month with color-coded priority dots on each date, then tap any day to inspect its full deadline agenda.',
    iconName: 'calendar-days',
  },
  {
    title: 'Subjects, priority & subtasks',
    description:
      'Group tasks by subject, assign priority levels, break big work into subtasks, and find anything fast with search, sorting, and All / Pending / Completed / Overdue filters.',
    iconName: 'list-checks',
  },
  {
    title: 'Backup & Restore with 24h undo',
    description:
      'Export and import your entire planner as a local JSON file with checksum verification and a 24-hour undo snapshot if you ever change your mind.',
    iconName: 'hard-drive-download',
  },
  {
    title: 'Light, Dark & System theme',
    description:
      'Switch smoothly between serene light mode, deep restful dark mode, or follow your Android system theme automatically.',
    iconName: 'sun-moon',
  },
];

export const HOW_IT_WORKS_STEPS: StepItem[] = [
  {
    number: '01',
    title: 'Add your assignment',
    description:
      'Enter the title, subject, due date, priority level, and optional subtasks. Everything saves straight to your phone’s local database.',
    detail: 'Takes under 10 seconds — no sign-up screen in your way.',
  },
  {
    number: '02',
    title: 'Set your reminder time',
    description:
      'Pick your daily Alert Time (default 8:00 PM). Deadline Buddy automatically schedules smart daily reminders starting 4 days before each deadline.',
    detail: 'Alarms survive restarts and run without an internet connection.',
  },
  {
    number: '03',
    title: 'Alarm rings, finish your work',
    description:
      'A real full-screen alarm wakes you with Stop, Snooze, and Complete buttons — keeping you on pace until the assignment is done.',
    detail: 'Mark complete right from the alarm screen or dashboard.',
  },
];

export const SCREENSHOTS: ScreenshotItem[] = [
  {
    id: 'dashboard',
    title: 'Dashboard',
    caption: 'Focus banner, weekly load radar, and pacing insight at a glance.',
    src: '/screens/dashboard.svg',
    alt: 'Deadline Buddy Dashboard screen showing focus banner, weekly load radar, and upcoming deadlines',
  },
  {
    id: 'assignments',
    title: 'Assignments',
    caption: 'Search, sort, filter by status, and check off subtasks by subject.',
    src: '/screens/assignments.svg',
    alt: 'Deadline Buddy Assignments screen showing search bar, status filters, and subtask checklists',
  },
  {
    id: 'calendar',
    title: 'Calendar',
    caption: 'Month grid with priority dots and a focused daily agenda below.',
    src: '/screens/calendar.svg',
    alt: 'Deadline Buddy Calendar month view with priority dots and daily agenda',
  },
  {
    id: 'alarm',
    title: 'Alarm',
    caption: 'Real full-screen alarm with Snooze, Stop, and Mark Complete.',
    src: '/screens/alarm.svg',
    alt: 'Deadline Buddy full-screen alarm interface with 8:00 PM alert, Snooze, Stop, and Mark Complete buttons',
  },
  {
    id: 'settings',
    title: 'Settings',
    caption: 'Custom Alert Time, theme picker, and checksum-verified JSON backup.',
    src: '/screens/settings.svg',
    alt: 'Deadline Buddy Settings screen with daily Alert Time, theme selector, and JSON backup controls',
  },
];

export const INSTALL_STEPS: InstallStepItem[] = [
  {
    number: 1,
    title: 'Download the APK',
    description:
      'Tap any Download button on this page and confirm in the dialog. Your browser will save DeadlineBuddy.apk to your Downloads folder.',
  },
  {
    number: 2,
    title: 'Allow "Install unknown apps" when asked',
    description:
      'Open the downloaded APK file. Android will prompt you to allow your browser (e.g., Chrome) to install apps — enable that toggle and return.',
  },
  {
    number: 3,
    title: 'If Play Protect warns, tap "Install anyway"',
    description:
      'Because this APK is distributed directly outside the Play Store, Google Play Protect may show an unrecognized developer prompt. Tap "More details" → "Install anyway".',
  },
  {
    number: 4,
    title: 'Open the app and allow notification & alarm permissions',
    description:
      'Launch Deadline Buddy and grant Notifications and Exact Alarms / Full-Screen Intent permissions so your 8:00 PM deadline alarms ring reliably on time.',
  },
];

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'free',
    question: 'Is it free?',
    answer:
      'Yes, Deadline Buddy is 100% free with no ads, no subscriptions, and no locked features. Every capability — full-screen alarms, weekly load radar, subtasks, and JSON backup — is included out of the box.',
  },
  {
    id: 'privacy',
    question: 'Does my data leave my phone?',
    answer:
      'Never. All of your assignments, subjects, subtasks, and settings live solely in a local database on your device. The release APK does not even request the Android INTERNET permission, so it is technically incapable of sending data anywhere.',
  },
  {
    id: 'alarm',
    question: 'Why did my alarm not ring?',
    answer:
      'Some Android manufacturers aggressively pause background apps to save battery. To guarantee your full-screen alarm rings on time, set Deadline Buddy’s battery usage to "Unrestricted" (turn off battery optimization) in Android Settings and make sure both Notifications and Alarms & Reminders permissions are enabled.',
  },
  {
    id: 'safe-apk',
    question: 'Is it safe to install an APK?',
    answer:
      'Yes — when downloaded directly from this official page. Because the release build requests zero internet access and requires no account or contacts permission, your data cannot leave your phone. You can verify permissions right in Android’s App Info screen after installing.',
  },
  {
    id: 'update',
    question: 'How do I update to a new version?',
    answer:
      'Open this page again, download the latest APK and install it over the old one. Your assignments stay on the phone. To be extra safe, export a backup from Settings first. The version shown at the top of this page is always the newest one.',
  },
  {
    id: 'play-store',
    question: 'When will it be on the Play Store?',
    answer:
      'Direct APK distribution lets updates ship fast and completely free for students right now. A Google Play Store release is planned once testing wraps up — in the meantime, you can export a checksum-verified JSON backup anytime and restore it seamlessly on future versions.',
  },
];
