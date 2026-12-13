/**
 * Latest-release metadata read from the GitHub Releases API, so the site always shows the
 * real version / size of the APK that "releases/latest/download" serves. No manual edits per release.
 */

export interface ReleaseInfo {
  /** Version without the leading "v", e.g. "1.0.1". */
  version: string;
  /** APK size in bytes, when the release has a DeadlineBuddy.apk asset. */
  sizeBytes: number | null;
  /** ISO date string of the publish time, or null. */
  publishedAt: string | null;
}

export const FALLBACK_VERSION = '1.0.0';

interface GithubAsset {
  name?: unknown;
  size?: unknown;
}

/** Validates the GitHub API payload. Returns null for anything unexpected (drafts, prereleases, bad shape). */
export function parseRelease(payload: unknown): ReleaseInfo | null {
  if (typeof payload !== 'object' || payload === null) return null;
  const data = payload as {
    tag_name?: unknown;
    published_at?: unknown;
    draft?: unknown;
    prerelease?: unknown;
    assets?: unknown;
  };
  if (data.draft === true || data.prerelease === true) return null;
  if (typeof data.tag_name !== 'string') return null;

  const version = data.tag_name.trim().replace(/^v/i, '');
  if (!/^\d+\.\d+\.\d+([-+][0-9A-Za-z.-]+)?$/.test(version)) return null;

  let sizeBytes: number | null = null;
  if (Array.isArray(data.assets)) {
    const apk = (data.assets as GithubAsset[]).find(
      (asset) => typeof asset?.name === 'string' && asset.name.toLowerCase().endsWith('.apk'),
    );
    if (apk && typeof apk.size === 'number' && apk.size > 0) sizeBytes = apk.size;
  }

  const publishedAt = typeof data.published_at === 'string' ? data.published_at : null;
  return { version, sizeBytes, publishedAt };
}

/** "owner/repo" only; anything else is rejected so a bad env value can never build a strange URL. */
export function isValidRepo(repo: string | undefined): repo is string {
  return typeof repo === 'string' && /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo.trim());
}

export function formatSizeMb(bytes: number | null): string | null {
  if (bytes === null || bytes <= 0) return null;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** "v1.0.1 · Android 7+ · 48.2 MB · Free" */
export function formatVersionLine(info: ReleaseInfo | null): string {
  const version = info?.version ?? FALLBACK_VERSION;
  const size = formatSizeMb(info?.sizeBytes ?? null);
  return ['v' + version, 'Android 7+', size, 'Free'].filter(Boolean).join(' · ');
}

/** Never throws; returns null when offline, rate limited (GitHub allows 60 req/h per IP) or misconfigured. */
export async function fetchLatestRelease(
  repo: string | undefined,
  fetchImpl: typeof fetch = fetch,
): Promise<ReleaseInfo | null> {
  if (!isValidRepo(repo)) return null;
  try {
    const response = await fetchImpl(`https://api.github.com/repos/${repo.trim()}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!response.ok) return null;
    return parseRelease(await response.json());
  } catch {
    return null;
  }
}
