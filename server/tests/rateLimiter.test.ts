import { describe, expect, it } from 'vitest';
import { SocketRateLimiter } from '../src/utils/rateLimiter.js';
import { loadConfig } from '../src/config/env.js';

describe('SocketRateLimiter & proxy configuration', () => {
  it('enforces exact window boundaries, recovers after expiry, and cleans up on disconnect', () => {
    const limiter = new SocketRateLimiter();
    const key = 'sock1:exp';
    const base = 1_000_000;

    for (let i = 0; i < 3; i++) {
      expect(limiter.allow(key, 3, 5_000, base + i * 10)).toBe(true);
    }
    // 4th event inside window rejected
    expect(limiter.allow(key, 3, 5_000, base + 500)).toBe(false);

    // Other event bucket on same socket stays independent
    expect(limiter.allow('sock1:gexit', 3, 5_000, base + 500)).toBe(true);

    // After window slides past, allowed again
    expect(limiter.allow(key, 3, 5_000, base + 5_050)).toBe(true);

    // Disconnect cleanup frees buckets
    limiter.clearPrefix('sock1');
    expect(limiter.allow(key, 3, 5_000, base + 5_060)).toBe(true);
    expect(limiter.allow(key, 3, 5_000, base + 5_070)).toBe(true);
    expect(limiter.allow(key, 3, 5_000, base + 5_080)).toBe(true);
  });

  it('bounds TRUST_PROXY_HOPS safely (0 local default, max 5)', () => {
    expect(loadConfig({}).TRUST_PROXY_HOPS).toBe(0);
    expect(loadConfig({ TRUST_PROXY_HOPS: '1' }).TRUST_PROXY_HOPS).toBe(1);
    expect(() => loadConfig({ TRUST_PROXY_HOPS: '10' })).toThrow();
    expect(() => loadConfig({ TRUST_PROXY_HOPS: '-1' })).toThrow();
  });
});
