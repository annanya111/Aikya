import { describe, expect, it } from 'vitest';
import {
  createRoomBodySchema,
  displayNameSchema,
  experienceChangeSchema,
  roomIdSchema,
  screenShareStartSchema,
} from '../src/schemas.js';

describe('@aikya/shared Zod schemas', () => {
  it('validates room IDs strictly', () => {
    expect(roomIdSchema.safeParse('abcDEF123456-_').success).toBe(true);
    expect(roomIdSchema.safeParse('too-short').success).toBe(false);
    expect(roomIdSchema.safeParse('bad spaces here!').success).toBe(false);
  });

  it('trims and bounds display and room names', () => {
    expect(displayNameSchema.parse('  Maya  ')).toBe('Maya');
    expect(displayNameSchema.safeParse('   ').success).toBe(false);
    expect(displayNameSchema.safeParse('a'.repeat(41)).success).toBe(false);
    expect(createRoomBodySchema.parse({ roomName: '   ' }).roomName).toBeUndefined();
    expect(createRoomBodySchema.parse({ roomName: ' Chai Time ' }).roomName).toBe('Chai Time');
  });

  it('validates experience modes and screen share metadata', () => {
    expect(experienceChangeSchema.safeParse({ experience: 'aikya-play' }).success).toBe(true);
    expect(experienceChangeSchema.safeParse({ experience: 'netflix-mode' }).success).toBe(false);
    expect(
      screenShareStartSchema.safeParse({ screenStreamId: 'stream-1', hasAudio: true, surface: 'browser' }).success,
    ).toBe(true);
  });
});
