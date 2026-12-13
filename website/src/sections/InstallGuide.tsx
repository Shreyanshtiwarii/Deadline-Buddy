import React from 'react';
import { Info, Smartphone } from 'lucide-react';
import { FadeInUp } from '../components/MotionPrimitives';
import { INSTALL_STEPS } from '../lib/content';

/**
 * 4-step Android APK installation guide with browser and iOS availability notes.
 */
export const InstallGuide: React.FC = () => {
  return (
    <section
      id="install"
      className="scroll-mt-20 border-y border-[#ebe4fa] bg-gradient-to-b from-[#f7f2ff]/60 to-[#fcf8ff] py-20 sm:py-24 dark:border-[#242136] dark:from-[#171522] dark:to-[#12111a]"
      aria-labelledby="install-heading"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <FadeInUp className="max-w-2xl">
          <p className="text-sm font-semibold text-[#7657e8] dark:text-[#a892f7]">
            Quick Android setup
          </p>
          <h2
            id="install-heading"
            className="text-balance mt-2 text-3xl font-bold tracking-tight text-[#1a1626] sm:text-4xl dark:text-[#F5F3FF]"
          >
            How to install the APK in under a minute
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#57506b] dark:text-[#A5A1B5]">
            Requires Android 7.0 or higher. Follow these four steps once after
            downloading.
          </p>
        </FadeInUp>

        <ol className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2">
          {INSTALL_STEPS.map((step, index) => (
            <li key={step.number} className="h-full">
              <FadeInUp delay={index * 0.05} className="h-full">
                <div className="flex h-full gap-4 rounded-2xl border border-[#e7dff9] bg-white p-6 shadow-[0_6px_22px_-12px_rgba(91,63,212,0.12)] dark:border-[#2b2740] dark:bg-[#1D1B29] dark:shadow-none">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f2ecff] text-sm font-bold tabular-nums text-[#7657e8] dark:bg-[#27233a] dark:text-[#b49ffa]">
                    {step.number}
                  </span>
                  <div>
                    <h3 className="text-base font-semibold tracking-tight text-[#1a1626] dark:text-[#F5F3FF]">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#5a5370] dark:text-[#A5A1B5]">
                      {step.description}
                    </p>
                  </div>
                </div>
              </FadeInUp>
            </li>
          ))}
        </ol>

        {/* Helpful notes */}
        <FadeInUp delay={0.12} className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex items-start gap-3 rounded-2xl border border-[#e4dbfa] bg-[#f4efff]/75 p-4 text-sm text-[#392e63] dark:border-[#322d4a] dark:bg-[#1D1B29] dark:text-[#d8d1f2]">
            <Info
              className="mt-0.5 h-4 w-4 shrink-0 text-[#7657e8] dark:text-[#a892f7]"
              aria-hidden="true"
            />
            <p className="leading-relaxed">
              If the download does not start, open this page in Chrome (not
              inside Instagram/WhatsApp browser).
            </p>
          </div>

          <div className="flex items-start gap-3 rounded-2xl border border-[#e4dbfa] bg-white p-4 text-sm text-[#57506b] dark:border-[#2b2740] dark:bg-[#1D1B29] dark:text-[#A5A1B5]">
            <Smartphone
              className="mt-0.5 h-4 w-4 shrink-0 text-[#7657e8] dark:text-[#a892f7]"
              aria-hidden="true"
            />
            <p className="leading-relaxed">
              Requires Android 7.0+. iOS is not available yet.
            </p>
          </div>
        </FadeInUp>
      </div>
    </section>
  );
};
