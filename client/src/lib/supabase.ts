import type { SupabaseClient } from '@supabase/supabase-js';
import { CLIENT_CONFIG } from './config';

let client: SupabaseClient | null | undefined;
let loadPromise: Promise<SupabaseClient | null> | null = null;
let cachedAccessToken: string | null = null;

/**
 * Dynamically imports @supabase/supabase-js ONLY when both browser-safe env vars
 * are configured, keeping the initial Landing Page & guest-room bundle lean.
 */
export async function getBrowserSupabaseClient(): Promise<SupabaseClient | null> {
  if (client !== undefined) return client;
  if (!CLIENT_CONFIG.supabaseUrl || !CLIENT_CONFIG.supabasePublishableKey) {
    client = null;
    return null;
  }
  if (!loadPromise) {
    loadPromise = import('@supabase/supabase-js')
      .then(({ createClient }) => {
        client = createClient(CLIENT_CONFIG.supabaseUrl, CLIENT_CONFIG.supabasePublishableKey, {
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
          },
        });
        return client;
      })
      .catch(() => {
        loadPromise = null;
        return null;
      });
  }
  return loadPromise;
}

export function isSupabaseClientConfigured(): boolean {
  return Boolean(CLIENT_CONFIG.supabaseUrl && CLIENT_CONFIG.supabasePublishableKey);
}

/** Module-level token reader so CallProvider never re-renders on auth state changes. */
export function setCachedAccessToken(token: string | null): void {
  cachedAccessToken = token;
}

export function getCachedAccessToken(): string | null {
  return cachedAccessToken;
}
