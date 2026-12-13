import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowDown, Download } from 'lucide-react';
import { CountUpNumber } from '../components/CountUpNumber';
import { PhoneMockup } from '../components/PhoneMockup';

interface HeroProps {
  versionLine: string;
  downloadCount: number | null;
  onOpenDownload: () => void;
}

/**
 * Primary above-the-fold Hero section featuring headline, copy, primary APK CTA,
 * secondary scroll CTA, live download counter, version metadata, and floating phone mockup.
 */
export const Hero: React.FC<HeroProps> = ({ versionLine, downloadCount, onOpenDownload }) => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <section className="relative overflow-hidden pt-10 pb-12 sm:pt-14 sm:pb-16 lg:pt-14 lg:pb-16">
      {/* Soft Serene Temporal radial background aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-1/2 -z-10 h-[520px] w-[880px] -translate-x-1/2 rounded-full bg-gradient-to-b from-[#7657e8]/14 via-[#a892f7]/8 to-transparent blur-3xl dark:from-[#7657e8]/22 dark:via-[#5e42cc]/10"
      />

      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8">
        {/* Left Copy Column */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="text-center lg:col-span-7 lg:text-left"
        >
          <p className="text-sm font-semibold tracking-tight text-[#7657e8] dark:text-[#a892f7]">
            Offline-first Android assignment planner
          </p>

          <h1 className="text-balance mt-4 text-[clamp(2.25rem,4.6vw,3.75rem)] font-bold leading-[1.08] tracking-tight text-[#1a1626] dark:text-[#F5F3FF]">
            Never miss an assignment deadline again.
          </h1>

          <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-[#554e6b] sm:text-lg lg:mx-0 dark:text-[#A5A1B5]">
            An offline-first deadline planner with real alarms. No login. No
            internet. No tracking.
          </p>

          {/* CTA Buttons */}
          <div className="mt-8 flex flex-col items-center justify-center gap-3.5 sm:flex-row lg:justify-start">
            <button
              type="button"
              onClick={onOpenDownload}
              className="inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-2xl bg-[#7657e8] px-6 text-sm font-semibold text-white shadow-[0_12px_28px_-8px_rgba(118,87,232,0.68)] transition-all hover:bg-[#6445d6] active:scale-[0.99] sm:w-auto whitespace-nowrap cursor-pointer"
            >
              <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Download APK (Android)</span>
            </button>

            <a
              href="#features"
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-[#dfd6f5] bg-white/80 px-6 text-sm font-semibold text-[#2d2642] transition-colors hover:bg-[#f4efff] sm:w-auto whitespace-nowrap dark:border-[#2e2a42] dark:bg-[#1D1B29]/90 dark:text-[#F5F3FF] dark:hover:bg-[#262236]"
            >
              <span>See features</span>
              <ArrowDown className="h-4 w-4 shrink-0" aria-hidden="true" />
            </a>
          </div>

          {/* Release Metadata & Live Download Counter */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs font-medium text-[#605878] sm:text-sm lg:justify-start dark:text-[#A5A1B5]">
            <span>{versionLine}</span>
            {downloadCount !== null && (
              <>
                <span aria-hidden="true" className="text-[#c5b9e8] dark:text-[#453f5e]">
                  |
                </span>
                <span
                  data-testid="hero-download-count"
                  className="text-[#3f3175] dark:text-[#d5cbff]"
                >
                  <CountUpNumber value={downloadCount} />
                </span>
              </>
            )}
          </div>
        </motion.div>

        {/* Right Phone Mockup Column */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: prefersReducedMotion ? 0 : 0.55,
            delay: prefersReducedMotion ? 0 : 0.1,
            ease: [0.16, 1, 0.3, 1],
          }}
          className="lg:col-span-5"
        >
          <PhoneMockup />
        </motion.div>
      </div>
    </section>
  );
};
