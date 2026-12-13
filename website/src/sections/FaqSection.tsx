import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { FadeInUp } from '../components/MotionPrimitives';
import { FAQ_ITEMS } from '../lib/content';

/**
 * Accessible FAQ accordion addressing pricing, privacy, alarm reliability, APK safety, and Play Store plans.
 */
export const FaqSection: React.FC = () => {
  const [openId, setOpenId] = useState<string | null>(FAQ_ITEMS[0]?.id ?? null);
  const prefersReducedMotion = useReducedMotion();

  const toggleItem = (id: string) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  return (
    <section
      id="faq"
      className="scroll-mt-20 py-20 sm:py-24"
      aria-labelledby="faq-heading"
    >
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <FadeInUp className="text-center">
          <p className="text-sm font-semibold text-[#7657e8] dark:text-[#a892f7]">
            Frequently asked questions
          </p>
          <h2
            id="faq-heading"
            className="text-balance mt-2 text-3xl font-bold tracking-tight text-[#1a1626] sm:text-4xl dark:text-[#F5F3FF]"
          >
            Straight answers before you install
          </h2>
        </FadeInUp>

        <div className="mt-10 space-y-3">
          {FAQ_ITEMS.map((item) => {
            const isOpen = openId === item.id;
            const panelId = `faq-panel-${item.id}`;
            const buttonId = `faq-button-${item.id}`;

            return (
              <div
                key={item.id}
                className="overflow-hidden rounded-2xl border border-[#ece5fb] bg-white transition-colors dark:border-[#2b2740] dark:bg-[#1D1B29]"
              >
                <h3>
                  <button
                    id={buttonId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => toggleItem(item.id)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4.5 text-left text-base font-semibold text-[#1a1626] transition-colors hover:text-[#7657e8] sm:px-6 dark:text-[#F5F3FF] dark:hover:text-[#b49ffa] cursor-pointer"
                  >
                    <span>{item.question}</span>
                    <ChevronDown
                      aria-hidden="true"
                      className={`h-5 w-5 shrink-0 text-[#7657e8] transition-transform duration-200 dark:text-[#a892f7] ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </h3>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      id={panelId}
                      role="region"
                      aria-labelledby={buttonId}
                      initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                      animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                      transition={{ duration: prefersReducedMotion ? 0 : 0.22, ease: [0.16, 1, 0.3, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="border-t border-[#f1ebfd] px-5 pt-3.5 pb-5 text-sm leading-relaxed text-[#57506b] sm:px-6 dark:border-[#2a273d] dark:text-[#A5A1B5]">
                        {item.answer}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
