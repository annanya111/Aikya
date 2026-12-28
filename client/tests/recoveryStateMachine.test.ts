import { describe, expect, it } from 'vitest';
import { RecoveryStateMachine } from '../src/services/sync/recoveryStateMachine';

describe('RecoveryStateMachine', () => {
  it('preserves live media during temporary signalling drop and restores cleanly', () => {
    const sm = new RecoveryStateMachine(3);
    sm.transition({ type: 'CONNECT_START' });
    sm.transition({ type: 'PC_CONNECTED' });

    const lost = sm.transition({ type: 'SIGNALLING_LOST' });
    expect(lost.phase).toBe('signalling-reconnecting');
    expect(lost.shouldPreserveMedia).toBe(true);
    expect(lost.shouldTriggerIceRestart).toBe(false);

    const back = sm.transition({ type: 'SIGNALLING_RESTORED' });
    expect(back.phase).toBe('connected');
    expect(back.message).toBeNull();
  });

  it('bounds ICE restart retries with backoff and transitions to failed after max attempts', () => {
    const sm = new RecoveryStateMachine(2);
    sm.transition({ type: 'PC_CONNECTED' });

    const a1 = sm.transition({ type: 'ICE_FAILED' }, 0);
    expect(a1.phase).toBe('ice-restarting');
    expect(a1.shouldTriggerIceRestart).toBe(true);
    expect(a1.iceRestartAttempts).toBe(1);

    const a2 = sm.transition({ type: 'ICE_FAILED' }, 0);
    expect(a2.phase).toBe('ice-restarting');
    expect(a2.iceRestartAttempts).toBe(2);
    expect(a2.nextBackoffMs).toBeGreaterThan(a1.nextBackoffMs);

    const exhausted = sm.transition({ type: 'ICE_FAILED' }, 0);
    expect(exhausted.phase).toBe('failed');
    expect(exhausted.shouldTriggerIceRestart).toBe(false);
    expect(exhausted.message).toContain('TURN');
  });

  it('stops attempting restarts after peer leaves or room expires', () => {
    const sm = new RecoveryStateMachine(3);
    sm.transition({ type: 'PC_CONNECTED' });
    const left = sm.transition({ type: 'PEER_LEFT' });
    expect(left.phase).toBe('peer-left');
    expect(left.shouldPreserveMedia).toBe(false);
    const after = sm.transition({ type: 'ICE_FAILED' });
    expect(after.shouldTriggerIceRestart).toBe(false);

    const exp = sm.transition({ type: 'ROOM_EXPIRED' });
    expect(exp.phase).toBe('expired');
  });
});
