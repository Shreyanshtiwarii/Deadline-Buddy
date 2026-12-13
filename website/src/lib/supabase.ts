import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Supabase client initialized from Vite environment variables.
 * If credentials are not configured (for example during local preview),
 * `supabase` stays null so the counter degrades gracefully without errors.
 */
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

function isValidHttpUrl(value: string | undefined): value is string {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const supabase: SupabaseClient | null =
  isValidHttpUrl(supabaseUrl) &&
  Boolean(supabaseAnonKey) &&
  !supabaseUrl.includes('your-project-ref')
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;

/**
 * Fetches the current download count from `downloads` row id = 1.
 * Returns null silently on any network, config, or permission error.
 */
export async function fetchDownloadCount(): Promise<number | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase
      .from('downloads')
      .select('count')
      .eq('id', 1)
      .single();

    if (error || !data || typeof data.count !== 'number') {
      return null;
    }
    return data.count;
  } catch {
    return null;
  }
}

/**
 * Calls the `increment_downloads` RPC without throwing.
 * Returns the updated count when available, or null silently on failure.
 */
export async function incrementDownloadCount(): Promise<number | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase.rpc('increment_downloads');
    if (error || typeof data !== 'number') {
      return null;
    }
    return data;
  } catch {
    return null;
  }
}
