import React, { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Smartphone } from 'lucide-react';
import { FadeInUp } from '../components/MotionPrimitives';
import { SCREENSHOTS, type ScreenshotItem } from '../lib/content';

interface ScreenCardProps {
  screen: ScreenshotItem;
}

const ScreenPhoneCard: React.FC<ScreenCardProps> = ({ screen }) => {
  const [hasError, setHasError] = useState(false);

  return (
    <figure className="w-[248px] shrink-0 snap-center sm:w-[264px]">
      {/* Phone Bezel */}
      <div className="overflow-hidden rounded-[34px] border-[5px] border-[#252136] bg-[#12111a] p-2 shadow-[0_18px_40px_-18px_rgba(45,30,110,0.35)] dark:border-[#302c46] dark:shadow-[0_18px_40px_-18px_rgba(0,0,0,0.75)]">
        <div
          aria-hidden="true"
          className="mx-auto mb-1.5 h-2 w-2 rounded-full bg-[#312c46]"
        />
        <div className="aspect-[9/19] w-full overflow-hidden rounded-[24px] bg-[#181624]">
          {hasError ? (
            <div className="flex h-full flex-col items-center justify-center bg-gradient-to-b from-[#231f38] to-[#12111a] p-6 text-center">
              <Smartphone
                className="mb-3 h-8 w-8 text-[#a892f7]"
                aria-hidden="true"
              />
              <p className="text-sm font-semibold text-[#F5F3FF]">
                {screen.title}
              </p>
              <p className="mt-1 text-xs text-[#A5A1B5]">
                Replace {screen.src}
              </p>
            </div>
          ) : (
            <img
              src={screen.src}
              alt={screen.alt}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setHasError(true)}
              className="h-full w-full object-cover"
            />
          )}
        </div>
      </div>

      <figcaption className="mt-4 px-1">
        <p className="text-sm font-semibold text-[#1a1626] dark:text-[#F5F3FF]">
          {screen.title}
        </p>
        <p className="mt-1 text-xs leading-relaxed text-[#605878] dark:text-[#A5A1B5]">
          {screen.caption}
        </p>
      </figcaption>
    </figure>
  );
};

/**
 * Horizontal scroll carousel showcasing all 5 core Deadline Buddy screens.
 */
export const Screenshots: React.FC = () => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const scrollToIndex = (index: number) => {
    const track = trackRef.current;
    if (!track) return;
    const clamped = Math.max(0, Math.min(SCREENSHOTS.length - 1, index));
    setActiveIndex(clamped);
    const child = track.children[clamped] as HTMLElement | undefined;
    if (child) {
      track.scrollTo({
        left: child.offsetLeft - track.offsetLeft,
        behavior: 'smooth',
      });
    }
  };

  const scrollByCard = (direction: 'prev' | 'next') => {
    scrollToIndex(direction === 'next' ? activeIndex + 1 : activeIndex - 1);
  };

  const handleScroll = () => {
    const track = trackRef.current;
    if (!track) return;
    // Card width differs by screen size, so find the card nearest to the current scroll position
    const cards = Array.from(track.children) as HTMLElement[];
    const atEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
    const distance = (card: HTMLElement) =>
      Math.abs(card.offsetLeft - track.offsetLeft - track.scrollLeft);
    const clamped = atEnd
      ? cards.length - 1
      : cards.reduce((best, card, i) => (distance(card) < distance(cards[best]) ? i : best), 0);
    if (clamped !== activeIndex) {
      setActiveIndex(clamped);
    }
  };

  return (
    <section
      id="screenshots"
      className="scroll-mt-20 py-20 sm:py-24"
      aria-labelledby="screenshots-heading"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <FadeInUp className="max-w-2xl">
            <p className="text-sm font-semibold text-[#7657e8] dark:text-[#a892f7]">
              Inside the app
            </p>
            <h2
              id="screenshots-heading"
              className="text-balance mt-2 text-3xl font-bold tracking-tight text-[#1a1626] sm:text-4xl dark:text-[#F5F3FF]"
            >
              Designed to feel calm, even during finals week
            </h2>
          </FadeInUp>

          <div className="flex items-center gap-2 self-start sm:self-end">
            <button
              type="button"
              onClick={() => scrollByCard('prev')}
              disabled={activeIndex === 0}
              aria-label="Scroll screenshots left"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#e3dbf7] bg-white text-[#3b3452] transition-colors hover:bg-[#f4efff] disabled:opacity-40 dark:border-[#2e2a42] dark:bg-[#1D1B29] dark:text-[#F5F3FF] dark:hover:bg-[#27233a] cursor-pointer disabled:cursor-default"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scrollByCard('next')}
              disabled={activeIndex === SCREENSHOTS.length - 1}
              aria-label="Scroll screenshots right"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#e3dbf7] bg-white text-[#3b3452] transition-colors hover:bg-[#f4efff] disabled:opacity-40 dark:border-[#2e2a42] dark:bg-[#1D1B29] dark:text-[#F5F3FF] dark:hover:bg-[#27233a] cursor-pointer disabled:cursor-default"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Interactive screen jump controls */}
        <div
          role="tablist"
          aria-label="Jump to app screen"
          className="no-scrollbar mt-6 flex items-center gap-1.5 overflow-x-auto sm:flex-wrap"
        >
          {SCREENSHOTS.map((screen, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={screen.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => scrollToIndex(idx)}
                className={`rounded-xl px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer shrink-0 ${
                  active
                    ? 'bg-[#7657e8] text-white shadow-xs'
                    : 'bg-[#f3edff]/80 text-[#524a68] hover:bg-[#ebe1ff] dark:bg-[#1D1B29] dark:text-[#A5A1B5] dark:hover:bg-[#27233a] dark:hover:text-[#F5F3FF]'
                }`}
              >
                {screen.title}
              </button>
            );
          })}
        </div>

        <div
          ref={trackRef}
          onScroll={handleScroll}
          tabIndex={0}
          role="region"
          aria-label="App screenshots carousel"
          className="no-scrollbar mt-7 flex snap-x snap-mandatory gap-6 overflow-x-auto pb-4"
        >
          {SCREENSHOTS.map((screen) => (
            <ScreenPhoneCard key={screen.id} screen={screen} />
          ))}
        </div>
      </div>
    </section>
  );
};
