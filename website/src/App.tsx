import { useCallback, useEffect, useRef, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { ConfirmDownloadModal } from './components/ConfirmDownloadModal';
import { Toast } from './components/Toast';
import {
  getApkUrl,
  shouldCountDownload,
  triggerApkDownload,
} from './lib/downloadLogic';
import { fetchLatestRelease, formatVersionLine, type ReleaseInfo } from './lib/release';
import { fetchDownloadCount, incrementDownloadCount } from './lib/supabase';
import {
  THEME_STORAGE_KEY,
  readStoredTheme,
  resolveTheme,
  type ThemePreference,
} from './lib/theme';
import { FaqSection } from './sections/FaqSection';
import { Features } from './sections/Features';
import { FinalCta } from './sections/FinalCta';
import { Footer } from './sections/Footer';
import { Hero } from './sections/Hero';
import { HowItWorks } from './sections/HowItWorks';
import { InstallGuide } from './sections/InstallGuide';
import { Navbar } from './sections/Navbar';
import { Screenshots } from './sections/Screenshots';
import { TrustStrip } from './sections/TrustStrip';

const TOAST_MESSAGE = 'Download started - check your notifications/downloads';

export default function App() {
  const [theme, setTheme] = useState<ThemePreference>(() => {
    if (typeof window === 'undefined') return 'system';
    return readStoredTheme(window.localStorage);
  });

  const [downloadCount, setDownloadCount] = useState<number | null>(null);
  const [release, setRelease] = useState<ReleaseInfo | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Ref timestamp prevents double counting on repeated confirms within 10 seconds
  const lastDownloadConfirmRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Synchronize theme preference with <html class="dark"> and localStorage
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const resolved = resolveTheme(theme, mediaQuery.matches);
      document.documentElement.classList.toggle('dark', resolved === 'dark');
    };

    applyTheme();
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage quota or privacy-mode errors
    }

    const handleSystemChange = () => {
      if (theme === 'system') {
        applyTheme();
      }
    };

    mediaQuery.addEventListener('change', handleSystemChange);
    return () => mediaQuery.removeEventListener('change', handleSystemChange);
  }, [theme]);

  // Fetch live download count from Supabase on mount; hide gracefully if unavailable
  useEffect(() => {
    let active = true;
    fetchDownloadCount().then((count) => {
      if (active && count !== null) {
        setDownloadCount(count);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Read the newest published version / APK size from GitHub Releases (silent fallback to defaults)
  useEffect(() => {
    let active = true;
    fetchLatestRelease(import.meta.env.VITE_GITHUB_REPO).then((info) => {
      if (active && info) setRelease(info);
    });
    return () => {
      active = false;
    };
  }, []);

  // Cleanup toast timer on unmount
  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showDownloadToast = useCallback(() => {
    setToastMessage(TOAST_MESSAGE);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 5000);
  }, []);

  const handleOpenDownload = useCallback(() => {
    setIsModalOpen(true);
  }, []);

  const handleCloseDownload = useCallback(() => {
    setIsModalOpen(false);
  }, []);

  const handleConfirmDownload = useCallback(() => {
    const apkUrl = getApkUrl(import.meta.env.VITE_APK_URL, import.meta.env.VITE_GITHUB_REPO);

    // 1. Immediately trigger APK download synchronously (no await, no window.open)
    triggerApkDownload(apkUrl);

    // 2. Non-blocking counter increment with 10-second double-count guard
    const now = Date.now();
    if (shouldCountDownload(lastDownloadConfirmRef.current, now)) {
      lastDownloadConfirmRef.current = now;
      void incrementDownloadCount().then((updatedCount) => {
        if (updatedCount !== null) {
          setDownloadCount(updatedCount);
        }
      });
    }

    // 3. Close modal and show confirmation toast
    setIsModalOpen(false);
    showDownloadToast();
  }, [showDownloadToast]);

  const versionLine = formatVersionLine(release);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#fcf8ff] text-[#1a1626] transition-colors duration-200 dark:bg-[#12111a] dark:text-[#F5F3FF]">
        {/* Skip link for keyboard navigation */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-[#7657e8] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
        >
          Skip to main content
        </a>

        <Navbar
          theme={theme}
          onThemeChange={setTheme}
          onOpenDownload={handleOpenDownload}
        />

        <main id="main-content">
          <Hero
            versionLine={versionLine}
            downloadCount={downloadCount}
            onOpenDownload={handleOpenDownload}
          />
          <TrustStrip />
          <Features />
          <HowItWorks />
          <Screenshots />
          <InstallGuide />
          <FaqSection />
          <FinalCta
            versionLine={versionLine}
            downloadCount={downloadCount}
            onOpenDownload={handleOpenDownload}
          />
        </main>

        <Footer />

        <ConfirmDownloadModal
          isOpen={isModalOpen}
          versionLine={versionLine}
          onClose={handleCloseDownload}
          onConfirm={handleConfirmDownload}
        />

        <Toast
          message={toastMessage}
          onDismiss={() => setToastMessage(null)}
        />
      </div>
    </MotionConfig>
  );
}
