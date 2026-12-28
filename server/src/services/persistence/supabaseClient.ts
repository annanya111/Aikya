import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { ServerConfig } from '../../config/env.js';

let cachedClient: SupabaseClient | null = null;
let cachedKey = '';

/**
 * Returns a server-only Supabase admin client when both SUPABASE_URL and
 * SUPABASE_SECRET_KEY are configured, or null when running in zero-DB guest mode.
 * Credentials are never logged.
 */
export function getServerSupabaseClient(config: Pick<ServerConfig, 'SUPABASE_URL' | 'SUPABASE_SECRET_KEY'>): SupabaseClient | null {
  if (!config.SUPABASE_URL || !config.SUPABASE_SECRET_KEY) {
    return null;
  }
  const cacheSig = `${config.SUPABASE_URL}::${config.SUPABASE_SECRET_KEY.length}`;
  if (cachedClient && cachedKey === cacheSig) {
    return cachedClient;
  }
  cachedClient = createClient(config.SUPABASE_URL, config.SUPABASE_SECRET_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  cachedKey = cacheSig;
  return cachedClient;
}
