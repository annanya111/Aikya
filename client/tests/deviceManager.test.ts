import { describe, expect, it } from 'vitest';
import { mapMediaError } from '../src/services/media/deviceManager';

describe('mapMediaError', () => {
  it('maps permission denied, not found, busy, and overconstrained errors clearly', () => {
    const denied = mapMediaError(Object.assign(new Error('denied'), { name: 'NotAllowedError' }));
    expect(denied.code).toBe('PERMISSION_DENIED');
    expect(denied.message.toLowerCase()).toContain('blocked');

    const missing = mapMediaError(Object.assign(new Error('none'), { name: 'NotFoundError' }));
    expect(missing.code).toBe('DEVICE_NOT_FOUND');

    const busy = mapMediaError(Object.assign(new Error('busy'), { name: 'NotReadableError' }));
    expect(busy.code).toBe('DEVICE_BUSY');

    const over = mapMediaError(Object.assign(new Error('over'), { name: 'OverconstrainedError' }));
    expect(over.code).toBe('OVERCONSTRAINED');
  });

  it('handles unknown non-Error throwables gracefully', () => {
    const unknown = mapMediaError('something weird');
    expect(unknown.code).toBe('UNKNOWN');
  });
});
