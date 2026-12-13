import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Download, X } from 'lucide-react';
import { AppIcon } from './AppIcon';

interface ConfirmDownloadModalProps {
  isOpen: boolean;
  versionLine: string;
  onClose: () => void;
  onConfirm: () => void;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Accessible, focus-trapped download confirmation dialog.
 * Closes on Escape key and backdrop click, restores focus on close.
 */
export const ConfirmDownloadModal: React.FC<ConfirmDownloadModalProps> = ({
  isOpen,
  versionLine,
  onClose,
  onConfirm,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const dialogRef = useRef<HTMLDivElement>(null);
  const confirmButtonRef = useRef<HTMLButtonElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    previouslyFocusedRef.current = document.activeElement as HTMLElement | null;

    // Move focus into the modal immediately
    const focusTimer = window.setTimeout(() => {
      confirmButtonRef.current?.focus();
    }, 10);

    // Lock body scroll while dialog is open
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
        );
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (event.shiftKey) {
          if (
            document.activeElement === first ||
            !dialogRef.current.contains(document.activeElement)
          ) {
            event.preventDefault();
            last.focus();
          }
        } else {
          if (
            document.activeElement === last ||
            !dialogRef.current.contains(document.activeElement)
          ) {
            event.preventDefault();
            first.focus();
          }
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
      previouslyFocusedRef.current?.focus();
    };
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="download-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              onClose();
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#12111a]/60 p-4 backdrop-blur-sm"
        >
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="download-modal-title"
            aria-describedby="download-modal-description"
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.96, y: 10 }
            }
            animate={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 1, scale: 1, y: 0 }
            }
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.96, y: 8 }
            }
            transition={{ duration: prefersReducedMotion ? 0 : 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-2xl border border-[#e6def8] bg-white p-6 shadow-2xl dark:border-[#2e2a42] dark:bg-[#1D1B29]"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close download dialog"
              className="absolute top-4 right-4 inline-flex h-9 w-9 items-center justify-center rounded-xl text-[#665e7d] transition-colors hover:bg-[#f4efff] hover:text-[#1a1626] dark:text-[#A5A1B5] dark:hover:bg-[#2a263d] dark:hover:text-[#F5F3FF] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="flex flex-col items-start">
              <div className="mb-4 rounded-2xl bg-[#f3edff] p-2.5 dark:bg-[#27233a]">
                <AppIcon className="h-11 w-11" />
              </div>

              <h2
                id="download-modal-title"
                className="text-xl font-bold tracking-tight text-[#1a1626] dark:text-[#F5F3FF]"
              >
                Download Deadline Buddy?
              </h2>

              <p
                id="download-modal-description"
                className="mt-2.5 text-sm leading-relaxed text-[#57506b] dark:text-[#A5A1B5]"
              >
                {versionLine}. After download, allow &apos;Install unknown apps&apos; to
                install.
              </p>

              <div className="mt-6 flex w-full flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-[#dfd6f5] bg-transparent px-4 text-sm font-medium text-[#3b3452] transition-colors hover:bg-[#f6f1ff] dark:border-[#34304a] dark:text-[#E2DFF0] dark:hover:bg-[#27233a] whitespace-nowrap cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  ref={confirmButtonRef}
                  type="button"
                  onClick={onConfirm}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#7657e8] px-5 text-sm font-semibold text-white shadow-[0_8px_20px_-6px_rgba(118,87,232,0.65)] transition-colors hover:bg-[#6445d6] whitespace-nowrap cursor-pointer"
                >
                  <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Confirm &amp; Download</span>
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
