import React from 'react';
import {
  AlarmClock,
  BellRing,
  CalendarDays,
  Clock,
  HardDriveDownload,
  ListChecks,
  Radar,
  SunMoon,
} from 'lucide-react';
import { FadeInUp } from '../components/MotionPrimitives';
import { FEATURES, type FeatureItem } from '../lib/content';

const FEATURE_ICONS: Record<
  FeatureItem['iconName'],
  React.ComponentType<{ className?: string }>
> = {
  'bell-ring': BellRing,
  'alarm-clock': AlarmClock,
  clock: Clock,
  radar: Radar,
  'calendar-days': CalendarDays,
  'list-checks': ListChecks,
  'hard-drive-download': HardDriveDownload,
  'sun-moon': SunMoon,
};

/**
 * 8-card feature grid highlighting every capability of Deadline Buddy.
 */
export const Features: React.FC = () => {
  return (
    <section
      id="features"
      className="scroll-mt-20 py-20 sm:py-24"
      aria-labelledby="features-heading"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <FadeInUp className="max-w-2xl">
          <p className="text-sm font-semibold text-[#7657e8] dark:text-[#a892f7]">
            Built for calm, reliable focus
          </p>
          <h2
            id="features-heading"
            className="text-balance mt-2 text-3xl font-bold tracking-tight text-[#1a1626] sm:text-4xl dark:text-[#F5F3FF]"
          >
            Everything you need to stay ahead of submissions
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#57506b] dark:text-[#A5A1B5]">
            Thoughtfully designed around student routines — persistent alarms,
            clear weekly pacing, and complete offline ownership.
          </p>
        </FadeInUp>

        <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((feature, index) => {
            const Icon = FEATURE_ICONS[feature.iconName];
            return (
              <FadeInUp key={feature.title} delay={(index % 4) * 0.05} className="h-full">
                <article className="flex h-full flex-col rounded-2xl border border-[#ece5fb] bg-white p-6 shadow-[0_6px_24px_-12px_rgba(91,63,212,0.12)] transition-transform duration-200 hover:-translate-y-0.5 dark:border-[#2a273d] dark:bg-[#1D1B29] dark:shadow-none">
                  <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[#f3edff] text-[#7657e8] dark:bg-[#27233a] dark:text-[#a892f7]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-semibold tracking-tight text-[#1a1626] dark:text-[#F5F3FF]">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#5a5370] dark:text-[#A5A1B5]">
                    {feature.description}
                  </p>
                </article>
              </FadeInUp>
            );
          })}
        </div>
      </div>
    </section>
  );
};
