import React, { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

interface CountUpNumberProps {
  value: number;
  durationMs?: number;
}

/**
 * Smoothly animates numeric transitions (e.g., download counter) using
 * requestAnimationFrame and tabular numerals. Honors prefers-reduced-motion.
 */
export const CountUpNumber: React.FC<CountUpNumberProps> = ({
  value,
  durationMs = 850,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [displayValue, setDisplayValue] = useState<number>(
    prefersReducedMotion ? value : 0,
  );
  const previousRef = useRef<number>(prefersReducedMotion ? value : 0);

  useEffect(() => {
    if (prefersReducedMotion) {
      setDisplayValue(value);
      previousRef.current = value;
      return;
    }

    const from = previousRef.current;
    const to = value;
    if (from === to) return;

    let frameId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      // Cubic ease-out for calm settling
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.round(from + (to - from) * eased);
      setDisplayValue(next);

      if (progress < 1) {
        frameId = requestAnimationFrame(step);
      } else {
        previousRef.current = to;
      }
    };

    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [value, durationMs, prefersReducedMotion]);

  const formatted = new Intl.NumberFormat('en-US').format(
    Math.max(0, displayValue),
  );

  return (
    <span className="tabular-nums font-semibold">
      {formatted} {value === 1 ? 'download' : 'downloads'}
    </span>
  );
};
