import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Download, Menu, X } from 'lucide-react';
import { AppIcon } from '../components/AppIcon';
import { ThemeToggle } from '../components/ThemeToggle';
import { NAV_LINKS } from '../lib/content';
import type { ThemePreference } from '../lib/theme';

interface NavbarProps {
  theme: ThemePreference;
  onThemeChange: (next: ThemePreference) => void;
  onOpenDownload: () => void;
}

/**
 * Sticky glassmorphism top navigation bar with brand mark, anchor links,
 * theme toggle, primary Download button, and accessible mobile menu.
 */
export const Navbar: React.FC<NavbarProps> = ({
  theme,
  onThemeChange,
  onOpenDownload,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  // Close the mobile menu on Escape, or when the screen grows to desktop width
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const desktop = window.matchMedia('(min-width: 768px)');
    const close = () => setMobileMenuOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    const onChange = () => desktop.matches && close();
    document.addEventListener('keydown', onKey);
    desktop.addEventListener('change', onChange);
    return () => {
      document.removeEventListener('keydown', onKey);
      desktop.removeEventListener('change', onChange);
    };
  }, [mobileMenuOpen]);

  return (
    <header className="sticky top-0 z-40 border-b border-[#e8e1f8]/80 bg-[#fcf8ff]/80 backdrop-blur-md transition-colors dark:border-[#262338]/90 dark:bg-[#12111a]/80">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 min-[360px]:px-4 sm:gap-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <a
          href="#"
          className="flex items-center gap-2.5 text-base font-bold tracking-tight text-[#1a1626] whitespace-nowrap shrink-0 dark:text-[#F5F3FF]"
        >
          <AppIcon className="h-8 w-8 shrink-0" />
          <span>Deadline Buddy</span>
        </a>

        {/* Desktop Nav Links */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-7 md:flex"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-[#524a68] transition-colors hover:text-[#7657e8] whitespace-nowrap shrink-0 dark:text-[#A5A1B5] dark:hover:text-[#F5F3FF]"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Desktop Actions */}
        <div className="hidden items-center gap-3 md:flex shrink-0">
          <ThemeToggle theme={theme} onChange={onThemeChange} />
          <button
            type="button"
            onClick={onOpenDownload}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#7657e8] px-4 text-sm font-semibold text-white shadow-[0_6px_18px_-6px_rgba(118,87,232,0.7)] transition-colors hover:bg-[#6445d6] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Download</span>
          </button>
        </div>

        {/* Mobile Controls */}
        <div className="flex items-center gap-2 md:hidden">
          <button
            type="button"
            onClick={onOpenDownload}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#7657e8] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#6445d6] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="max-[359px]:sr-only">Download</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation-drawer"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#e6def8] bg-white/80 text-[#2b2440] transition-colors hover:bg-[#f3edff] dark:border-[#2e2a42] dark:bg-[#1D1B29] dark:text-[#F5F3FF] cursor-pointer"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            id="mobile-navigation-drawer"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
            className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-[#e8e1f8] bg-[#fcf8ff]/95 px-4 pt-3 pb-5 shadow-lg backdrop-blur-lg md:hidden dark:border-[#262338] dark:bg-[#12111a]/95"
          >
            <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex h-11 items-center rounded-xl px-3 text-sm font-medium text-[#2d2642] transition-colors hover:bg-[#f3edff] dark:text-[#F5F3FF] dark:hover:bg-[#1D1B29]"
                >
                  {link.label}
                </a>
              ))}
            </nav>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#e8e1f8] pt-4 dark:border-[#262338]">
              <span className="text-xs font-medium text-[#605878] dark:text-[#A5A1B5]">
                Appearance
              </span>
              <ThemeToggle theme={theme} onChange={onThemeChange} showLabels />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
