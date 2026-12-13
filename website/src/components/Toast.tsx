import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { CheckCircle2, X } from 'lucide-react';

interface ToastProps {
  message: string | null;
  onDismiss: () => void;
}

/**
 * Non-intrusive bottom toast banner announcing download start.
 */
export const Toast: React.FC<ToastProps> = ({ message, onDismiss }) => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-4"
    >
      <AnimatePresence>
        {message && (
          <motion.div
            key="download-toast"
            role="status"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
            className="pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl border border-[#dfd7f6] bg-[#1a1626] px-4 py-3 text-sm font-medium text-[#F5F3FF] shadow-xl dark:border-[#36314f] dark:bg-[#242133]"
          >
            <CheckCircle2
              className="h-4 w-4 shrink-0 text-emerald-400"
              aria-hidden="true"
            />
            <span className="leading-snug">{message}</span>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss notification"
              className="ml-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#A5A1B5] transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
