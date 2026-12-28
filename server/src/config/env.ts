import { z } from 'zod';
import { ROOM_LIMITS } from '@aikya/shared';

const optionalUrl = z
  .string()
  .optional()
  .transform((v) => {
    const t = v?.trim();
    return t ? t : undefined;
  })
  .pipe(z.url().optional());

const optionalSecret = z
  .string()
  .optional()
  .transform((v) => {
    const t = v?.trim();
    return t ? t : undefined;
  });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173,http://127.0.0.1:5173'),
  ROOM_TTL_MS: z.coerce.number().int().min(10_000).default(ROOM_LIMITS.DEFAULT_TTL_MS),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1_000).default(60_000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().min(5).default(60),
  // Reverse-proxy hop count for Express `trust proxy` (0 = local dev / direct, 1 = Render/Fly single proxy).
  // Bounded 0–5 so spoofed X-Forwarded-For headers are never blindly trusted.
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  // Public-release safety gate: keep false unless verified age assurance is implemented.
  // Self-declared 18+ consent is NOT verified age.
  ENABLE_ADULT_DECK: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  // Optional Phase 4.5 persistence (Supabase PostgreSQL + Auth).
  // Server-side secret MUST never be exposed in VITE_* variables or logs.
  SUPABASE_URL: optionalUrl,
  SUPABASE_SECRET_KEY: optionalSecret,
});

export type ServerConfig = z.infer<typeof envSchema> & {
  allowedOrigins: string[];
};

export function loadConfig(source: NodeJS.ProcessEnv = process.env): ServerConfig {
  const parsed = envSchema.parse(source);
  const allowedOrigins = parsed.CLIENT_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
  return {
    ...parsed,
    allowedOrigins,
  };
}
