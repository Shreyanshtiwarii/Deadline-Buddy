/**
 * Pure download flow utilities and double-counting prevention rules.
 */

export const DOUBLE_COUNT_WINDOW_MS = 10_000;
export const APK_FILENAME = 'DeadlineBuddy.apk';
export const DEFAULT_APK_URL =
  'https://github.com/Shreyanshtiwarii/Deadline-Buddy/releases/latest/download/DeadlineBuddy.apk';

/**
 * Determines whether a download confirmation should increment the counter.
 * Repeated confirms within 10 seconds are ignored to prevent double counting.
 */
export function shouldCountDownload(
  lastTriggeredAt: number | null,
  now: number,
  windowMs: number = DOUBLE_COUNT_WINDOW_MS,
): boolean {
  if (lastTriggeredAt === null) {
    return true;
  }
  return now - lastTriggeredAt >= windowMs;
}

/**
 * Resolves the configured APK URL with a safe fallback.
 */
export function getApkUrl(envUrl?: string, repo?: string): string {
  const trimmed = envUrl?.trim();
  if (trimmed && trimmed.length > 0) return trimmed;
  const cleanRepo = repo?.trim();
  if (cleanRepo && /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(cleanRepo)) {
    return `https://github.com/${cleanRepo}/releases/latest/download/${APK_FILENAME}`;
  }
  return DEFAULT_APK_URL;
}

/**
 * Formats the live download counter label cleanly.
 */
export function formatDownloadLabel(count: number): string {
  const safeCount = Math.max(0, Math.floor(count));
  const formatted = new Intl.NumberFormat('en-US').format(safeCount);
  return `${formatted} ${safeCount === 1 ? 'download' : 'downloads'}`;
}

/**
 * Immediately triggers a browser file download using a temporary hidden <a> tag.
 * Does NOT use window.open, does NOT navigate away, and runs synchronously.
 */
export function triggerApkDownload(url: string, doc: Document = document): void {
  const link = doc.createElement('a');
  link.href = url;
  link.download = APK_FILENAME;
  link.rel = 'noopener noreferrer';
  link.style.display = 'none';
  doc.body.appendChild(link);
  link.click();
  doc.body.removeChild(link);
}
