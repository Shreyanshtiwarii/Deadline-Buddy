import React from 'react';
import { Download } from 'lucide-react';
import { CountUpNumber } from '../components/CountUpNumber';
import { FadeInUp } from '../components/MotionPrimitives';

interface FinalCtaProps {
  versionLine: string;
  downloadCount: number | null;
  onOpenDownload: () => void;
}

/**
 * Closing call-to-action banner repeating the Download CTA and live download counter.
 */
export const FinalCta: React.FC<FinalCtaProps> = ({
  versionLine,
  downloadCount,
  onOpenDownload,
}) => {
  return (
    <section className="py-12 pb-20 sm:py-16 sm:pb-24" aria-labelledby="final-cta-heading">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <FadeInUp>
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#7657e8] via-[#6848dc] to-[#4f33b8] px-6 py-12 text-center text-white shadow-[0_24px_60px_-20px_rgba(118,87,232,0.55)] sm:px-12 sm:py-16">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-white/10 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-[#c4b5fd]/15 blur-3xl"
            />

            <div className="relative mx-auto max-w-2xl">
              <h2
                id="final-cta-heading"
                className="text-balance text-3xl font-bold tracking-tight sm:text-4xl"
              >
                Ready to finish every assignment on time?
              </h2>
              <p className="mt-3.5 text-base leading-relaxed text-white/85">
                Install Deadline Buddy in seconds. 100% offline, zero ads, and
                real alarms that survive phone reboots.
              </p>

              <div className="mt-8 flex flex-col items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onOpenDownload}
                  className="inline-flex h-12 items-center justify-center gap-2.5 rounded-2xl bg-white px-7 text-sm font-semibold text-[#4f33b8] shadow-lg transition-colors hover:bg-[#f5f1ff] whitespace-nowrap cursor-pointer"
                >
                  <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Download APK (Android)</span>
                </button>

                <div className="mt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-medium text-white/85 sm:text-sm">
                  <span>{versionLine}</span>
                  {downloadCount !== null && (
                    <>
                      <span aria-hidden="true" className="text-white/45">
                        |
                      </span>
                      <span data-testid="cta-download-count">
                        <CountUpNumber value={downloadCount} />
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </FadeInUp>
      </div>
    </section>
  );
};
