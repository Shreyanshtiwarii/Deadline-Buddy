import React from 'react';
import { FadeInUp } from '../components/MotionPrimitives';
import { HOW_IT_WORKS_STEPS } from '../lib/content';

/**
 * 3-step animated workflow illustrating how Deadline Buddy prevents missed deadlines.
 */
export const HowItWorks: React.FC = () => {
  return (
    <section
      id="how-it-works"
      className="scroll-mt-20 border-y border-[#ebe4fa] bg-gradient-to-b from-[#f7f2ff]/60 to-[#fcf8ff] py-20 sm:py-24 dark:border-[#242136] dark:from-[#171522] dark:to-[#12111a]"
      aria-labelledby="how-it-works-heading"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <FadeInUp className="max-w-2xl">
          <p className="text-sm font-semibold text-[#7657e8] dark:text-[#a892f7]">
            How it works
          </p>
          <h2
            id="how-it-works-heading"
            className="text-balance mt-2 text-3xl font-bold tracking-tight text-[#1a1626] sm:text-4xl dark:text-[#F5F3FF]"
          >
            Three calm steps from assignment to submitted
          </h2>
        </FadeInUp>

        <div className="relative mt-12 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {HOW_IT_WORKS_STEPS.map((step, index) => (
            <FadeInUp key={step.number} delay={index * 0.08} className="h-full">
              <div className="relative flex h-full flex-col justify-between rounded-2xl border border-[#e7dff9] bg-white p-6 shadow-[0_8px_24px_-14px_rgba(91,63,212,0.14)] dark:border-[#2b2740] dark:bg-[#1D1B29] dark:shadow-none">
                <div>
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#7657e8] text-sm font-bold tabular-nums text-white">
                    {step.number}
                  </span>
                  <h3 className="mt-5 text-lg font-semibold tracking-tight text-[#1a1626] dark:text-[#F5F3FF]">
                    {step.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#57506b] dark:text-[#A5A1B5]">
                    {step.description}
                  </p>
                </div>

                <p className="mt-6 border-t border-[#efe9fc] pt-4 text-xs font-medium text-[#6e52db] dark:border-[#2b2740] dark:text-[#b49ffa]">
                  {step.detail}
                </p>
              </div>
            </FadeInUp>
          ))}
        </div>
      </div>
    </section>
  );
};
