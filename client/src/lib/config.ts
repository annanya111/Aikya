export const CLIENT_CONFIG = {
  apiBaseUrl: (import.meta.env['VITE_API_BASE_URL'] as string | undefined) || '',
  socketUrl: (import.meta.env['VITE_SOCKET_URL'] as string | undefined) || undefined,
  stunUrls: (
    (import.meta.env['VITE_STUN_URLS'] as string | undefined) ||
    'stun:stun.l.google.com:19302,stun:stun1.l.google.com:19302'
  )
    .split(',')
    .map((u) => u.trim())
    .filter((u) => u.length > 0),
  turnUrl: (import.meta.env['VITE_TURN_URL'] as string | undefined)?.trim() || '',
  turnUsername: (import.meta.env['VITE_TURN_USERNAME'] as string | undefined)?.trim() || '',
  turnCredential: (import.meta.env['VITE_TURN_CREDENTIAL'] as string | undefined)?.trim() || '',
  // Optional Phase 4.5 browser-safe Supabase config (never put secret/service-role keys here).
  supabaseUrl: (import.meta.env['VITE_SUPABASE_URL'] as string | undefined)?.trim() || '',
  supabasePublishableKey: (import.meta.env['VITE_SUPABASE_PUBLISHABLE_KEY'] as string | undefined)?.trim() || '',
} as const;

export function buildIceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [];
  if (CLIENT_CONFIG.stunUrls.length > 0) {
    servers.push({ urls: CLIENT_CONFIG.stunUrls });
  }
  if (CLIENT_CONFIG.turnUrl && CLIENT_CONFIG.turnUsername && CLIENT_CONFIG.turnCredential) {
    servers.push({
      urls: CLIENT_CONFIG.turnUrl,
      username: CLIENT_CONFIG.turnUsername,
      credential: CLIENT_CONFIG.turnCredential,
    });
  }
  return servers;
}
