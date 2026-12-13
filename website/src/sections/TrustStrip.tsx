import React from 'react';
import { Database, ShieldCheck, UserX, WifiOff } from 'lucide-react';
import { FadeInUp } from '../components/MotionPrimitives';
import { TRUST_ITEMS, type TrustItem } from '../lib/content';

const ICONS: Record<
  TrustItem['iconName'],
  React.ComponentType<{ className?: string }>
> = {
  'wifi-off': WifiOff,
  'user-x': UserX,
  'shield-check': ShieldCheck,
  database: Database,
};

/**
 * 4-column privacy and offline-first trust strip directly beneath the hero.
 */
export const TrustStrip: React.FC = () => {
  return (
    <section
      aria-label="Privacy and offline guarantees"
      className="border-y border-[#ebe4fa] bg-white/70 py-8 dark:border-[#242136] dark:bg-[#171522]/70"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST_ITEMS.map((item, idx) => {
            const Icon = ICONS[item.iconName];
            return (
              <FadeInUp key={item.title} delay={idx * 0.05}>
                <div className="flex items-center gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#f2ecff] text-[#7657e8] dark:bg-[#231f36] dark:text-[#a892f7]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#1a1626] dark:text-[#F5F3FF]">
                      {item.title}
                    </p>
                    <p className="text-xs text-[#645c7a] dark:text-[#A5A1B5]">
                      {item.subtitle}
                    </p>
                  </div>
                </div>
              </FadeInUp>
            );
          })}
        </div>
      </div>
    </section>
  );
};
