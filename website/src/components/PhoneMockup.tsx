import React from 'react';
import {
  AlarmClock,
  CalendarDays,
  CheckSquare,
  Home,
  Plus,
  Settings,
  WifiOff,
} from 'lucide-react';

interface MockDeadline {
  title: string;
  subject: string;
  due: string;
  subtasks: string;
  priority: 'High' | 'Medium' | 'Low';
}

const MOCK_DEADLINES: MockDeadline[] = [
  {
    title: 'DBMS Normalization Report',
    subject: 'Database Systems',
    due: 'Due tomorrow',
    subtasks: '3/4 subtasks',
    priority: 'High',
  },
  {
    title: 'OS Process Scheduler Lab',
    subject: 'Operating Systems',
    due: 'In 3 days',
    subtasks: 'Reminder active',
    priority: 'Medium',
  },
  {
    title: 'Computer Networks Quiz Prep',
    subject: 'Networks',
    due: 'In 5 days',
    subtasks: '2/3 subtasks',
    priority: 'Low',
  },
];

const PRIORITY_STYLES: Record<MockDeadline['priority'], string> = {
  High: 'bg-rose-500/12 text-rose-700 dark:bg-rose-400/15 dark:text-rose-300',
  Medium: 'bg-amber-500/14 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300',
  Low: 'bg-emerald-500/12 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-300',
};

/**
 * Pure CSS-built Android phone mockup depicting the Deadline Buddy dashboard
 * (focus banner, 3 deadline cards with priority badges, bottom nav with center add button).
 */
export const PhoneMockup: React.FC = () => {
  return (
    <div
      aria-label="Preview of the Deadline Buddy Android app dashboard"
      className="animate-serene-float relative mx-auto w-full max-w-[320px] sm:max-w-[340px]"
    >
      {/* Subtle ambient glow behind device */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-6 rounded-[48px] bg-gradient-to-br from-[#7657e8]/25 via-[#9b82f6]/10 to-transparent blur-2xl dark:from-[#7657e8]/30 dark:via-[#7657e8]/10"
      />

      {/* Android Device Bezel */}
      <div className="relative rounded-[42px] border-[6px] border-[#242033] bg-[#fcf8ff] p-3.5 shadow-[0_28px_70px_-20px_rgba(61,42,138,0.35)] dark:border-[#2c2840] dark:bg-[#12111a] dark:shadow-[0_28px_70px_-20px_rgba(0,0,0,0.75)]">
        {/* Camera Punch-hole */}
        <div
          aria-hidden="true"
          className="mx-auto mb-2.5 h-3 w-3 rounded-full bg-[#242033] dark:bg-[#2c2840]"
        />

        {/* Status Bar */}
        <div className="mb-3 flex items-center justify-between px-1.5 text-[11px] font-medium text-[#5d5672] dark:text-[#A5A1B5]">
          <span className="tabular-nums font-semibold text-[#1a1626] dark:text-[#F5F3FF]">
            8:00
          </span>
          <div className="flex items-center gap-1.5">
            <WifiOff className="h-3 w-3 text-[#7657e8]" aria-hidden="true" />
            <span>Offline</span>
            <span className="ml-1 inline-flex h-2.5 w-5 items-center rounded-[3px] border border-current p-[1px]">
              <span className="h-full w-3.5 rounded-[1px] bg-emerald-500" />
            </span>
          </div>
        </div>

        {/* App Header */}
        <div className="mb-3 flex items-baseline justify-between px-1">
          <p className="text-base font-bold tracking-tight text-[#1a1626] dark:text-[#F5F3FF]">
            Dashboard
          </p>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#685f82] dark:text-[#A5A1B5]">
            <AlarmClock className="h-3 w-3 text-[#7657e8]" aria-hidden="true" />
            <span className="tabular-nums">8:00 PM</span>
          </span>
        </div>

        {/* Focus Banner */}
        <div className="mb-3.5 rounded-2xl bg-gradient-to-br from-[#7657e8] to-[#5b3fd4] p-3.5 text-white shadow-sm">
          <div className="flex items-center justify-between text-[11px] font-medium text-white/80">
            <span>Focus banner</span>
            <span className="tabular-nums">3 active</span>
          </div>
          <p className="mt-1 text-sm font-semibold tracking-tight">
            Steady week ahead
          </p>
          <p className="mt-0.5 text-[11.5px] leading-relaxed text-white/85">
            Start DBMS Normalization tonight. Daily alarm armed for 8:00 PM.
          </p>
        </div>

        {/* Section Label */}
        <div className="mb-2 flex items-center justify-between px-1">
          <span className="text-xs font-semibold text-[#2a243d] dark:text-[#F5F3FF]">
            Upcoming deadlines
          </span>
          <span className="text-[11px] text-[#6d6584] dark:text-[#A5A1B5]">
            Sorted by due date
          </span>
        </div>

        {/* 3 Deadline Cards */}
        <div className="space-y-2.5">
          {MOCK_DEADLINES.map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-[#ece6fb] bg-white p-3 shadow-[0_2px_10px_rgba(118,87,232,0.05)] dark:border-[#2b283d] dark:bg-[#1D1B29] dark:shadow-none"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-[#1a1626] dark:text-[#F5F3FF]">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#645c7a] dark:text-[#A5A1B5]">
                    {item.subject} · {item.due}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-lg px-2 py-0.5 text-[10px] font-semibold ${PRIORITY_STYLES[item.priority]}`}
                >
                  {item.priority}
                </span>
              </div>
              <p className="mt-1.5 text-[10.5px] font-medium text-[#7657e8] dark:text-[#a892f7]">
                {item.subtasks}
              </p>
            </div>
          ))}
        </div>

        {/* Bottom Navigation Bar with Center Add Button */}
        <div className="relative mt-4 flex items-center justify-between rounded-2xl border border-[#ece6fb] bg-white/95 px-3 py-2.5 dark:border-[#2a273b] dark:bg-[#181624]">
          <div className="flex flex-col items-center gap-0.5 text-[#7657e8]">
            <Home className="h-4 w-4" aria-hidden="true" />
            <span className="text-[9.5px] font-semibold">Home</span>
          </div>
          <div className="flex flex-col items-center gap-0.5 text-[#756d8c] dark:text-[#A5A1B5]">
            <CheckSquare className="h-4 w-4" aria-hidden="true" />
            <span className="text-[9.5px]">Tasks</span>
          </div>

          {/* Center Floating Add Button */}
          <div
            aria-hidden="true"
            className="-mt-7 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#7657e8] text-white shadow-[0_8px_20px_rgba(118,87,232,0.45)] ring-4 ring-[#fcf8ff] dark:ring-[#12111a]"
          >
            <Plus className="h-5 w-5" />
          </div>

          <div className="flex flex-col items-center gap-0.5 text-[#756d8c] dark:text-[#A5A1B5]">
            <CalendarDays className="h-4 w-4" aria-hidden="true" />
            <span className="text-[9.5px]">Calendar</span>
          </div>
          <div className="flex flex-col items-center gap-0.5 text-[#756d8c] dark:text-[#A5A1B5]">
            <Settings className="h-4 w-4" aria-hidden="true" />
            <span className="text-[9.5px]">Settings</span>
          </div>
        </div>
      </div>
    </div>
  );
};
