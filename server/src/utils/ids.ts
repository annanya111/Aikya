import crypto from 'node:crypto';

export function generateRoomId(): string {
  // 12 bytes = 96 bits of entropy, URL-safe base64 (16 chars)
  return crypto.randomBytes(12).toString('base64url');
}

export function generateParticipantId(): string {
  return `p_${crypto.randomBytes(9).toString('base64url')}`;
}

export function generateReconnectToken(): string {
  return crypto.randomBytes(24).toString('base64url');
}

export function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
