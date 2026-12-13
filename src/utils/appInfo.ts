/** Minimal shape of expo-constants that we read (keeps this file free of native imports so it is unit-testable). */
export interface ConstantsLike {
  nativeBuildVersion?: string | null;
  expoConfig?: {
    version?: string;
    ios?: { buildNumber?: string };
    android?: { versionCode?: number };
  } | null;
}

/**
 * The real build number: the value baked into the installed binary (iOS CFBundleVersion / Android versionCode,
 * exposed as `nativeBuildVersion`), falling back to the app config (iOS `buildNumber` / Android `versionCode`).
 * Returns null when unknown (e.g. web or Expo Go without a config value).
 */
export function buildNumber(os: string, c: ConstantsLike): string | null {
  const native = c.nativeBuildVersion;
  if (native != null && String(native).trim() !== '') return String(native);
  if (os === 'ios') return c.expoConfig?.ios?.buildNumber ?? null;
  if (os === 'android') return c.expoConfig?.android?.versionCode != null ? String(c.expoConfig.android.versionCode) : null;
  return null;
}

/** "v1.0.0 (build 1)", or just "v1.0.0" when the build number is unknown. */
export function versionLabel(os: string, c: ConstantsLike): string {
  const v = c.expoConfig?.version ?? '1.0.0';
  const b = buildNumber(os, c);
  return b ? `v${v} (build ${b})` : `v${v}`;
}
