import type { RecoveryPhase } from './types';

export type RecoveryEvent =
  | { type: 'CONNECT_START' }
  | { type: 'PC_CONNECTED' }
  | { type: 'SIGNALLING_LOST' }
  | { type: 'SIGNALLING_RESTORED' }
  | { type: 'ICE_DISCONNECTED' }
  | { type: 'ICE_FAILED' }
  | { type: 'ICE_RESTART_TRIGGERED' }
  | { type: 'PEER_LEFT' }
  | { type: 'ROOM_EXPIRED' }
  | { type: 'RESET' };

export interface RecoverySnapshot {
  phase: RecoveryPhase;
  message: string | null;
  iceRestartAttempts: number;
  shouldTriggerIceRestart: boolean;
  shouldPreserveMedia: boolean;
  nextBackoffMs: number;
}

/**
 * Deterministic connection recovery state machine.
 * - Preserves live WebRTC media during temporary Socket.io drops.
 * - Uses bounded ICE restart retries with exponential backoff + jitter.
 * - Prevents duplicate concurrent restart storms.
 */
export class RecoveryStateMachine {
  private phase: RecoveryPhase = 'idle';
  private iceRestartAttempts = 0;
  private signallingLost = false;
  private mediaActive = false;
  private readonly maxIceRestarts: number;

  constructor(maxIceRestarts = 3) {
    this.maxIceRestarts = maxIceRestarts;
  }

  get currentPhase(): RecoveryPhase {
    return this.phase;
  }

  get attempts(): number {
    return this.iceRestartAttempts;
  }

  transition(event: RecoveryEvent, jitter = Math.random()): RecoverySnapshot {
    let shouldTriggerIceRestart = false;

    switch (event.type) {
      case 'RESET':
        this.phase = 'idle';
        this.iceRestartAttempts = 0;
        this.signallingLost = false;
        this.mediaActive = false;
        break;
      case 'CONNECT_START':
        this.phase = 'connecting';
        break;
      case 'PC_CONNECTED':
        this.mediaActive = true;
        this.iceRestartAttempts = 0;
        this.phase = this.signallingLost ? 'signalling-reconnecting' : 'connected';
        break;
      case 'SIGNALLING_LOST':
        this.signallingLost = true;
        if (this.phase !== 'failed' && this.phase !== 'expired' && this.phase !== 'peer-left') {
          this.phase = 'signalling-reconnecting';
        }
        break;
      case 'SIGNALLING_RESTORED':
        this.signallingLost = false;
        if (this.phase === 'signalling-reconnecting') {
          this.phase = this.mediaActive ? 'connected' : 'connecting';
        }
        break;
      case 'ICE_DISCONNECTED':
        if (this.phase !== 'peer-left' && this.phase !== 'expired') {
          this.phase = 'ice-disconnected';
        }
        break;
      case 'ICE_FAILED':
        if (this.phase === 'peer-left' || this.phase === 'expired') break;
        if (this.iceRestartAttempts < this.maxIceRestarts) {
          this.phase = 'ice-restarting';
          this.iceRestartAttempts += 1;
          shouldTriggerIceRestart = true;
        } else {
          this.phase = 'failed';
        }
        break;
      case 'ICE_RESTART_TRIGGERED':
        if (this.phase === 'ice-disconnected' && this.iceRestartAttempts < this.maxIceRestarts) {
          this.phase = 'ice-restarting';
          this.iceRestartAttempts += 1;
          shouldTriggerIceRestart = true;
        } else if (this.iceRestartAttempts >= this.maxIceRestarts) {
          this.phase = 'failed';
        }
        break;
      case 'PEER_LEFT':
        this.phase = 'peer-left';
        this.mediaActive = false;
        this.iceRestartAttempts = 0;
        break;
      case 'ROOM_EXPIRED':
        this.phase = 'expired';
        this.mediaActive = false;
        this.iceRestartAttempts = 0;
        break;
    }

    const baseDelay = 1_500 * Math.pow(2, Math.max(0, this.iceRestartAttempts - 1));
    const nextBackoffMs = Math.min(15_000, Math.round(baseDelay + jitter * 500));

    return {
      phase: this.phase,
      message: messageForPhase(this.phase, this.iceRestartAttempts, this.maxIceRestarts),
      iceRestartAttempts: this.iceRestartAttempts,
      shouldTriggerIceRestart,
      shouldPreserveMedia: this.mediaActive && this.phase !== 'peer-left' && this.phase !== 'expired',
      nextBackoffMs,
    };
  }
}

function messageForPhase(phase: RecoveryPhase, attempts: number, maxAttempts: number): string | null {
  switch (phase) {
    case 'signalling-reconnecting':
      return 'Reconnecting room signalling — your active call remains open.';
    case 'ice-disconnected':
      return 'Connection interrupted — checking if the network recovers…';
    case 'ice-restarting':
      return `Trying to restore your connection (attempt ${attempts} of ${maxAttempts})…`;
    case 'failed':
      return 'Could not re-establish a direct connection. Strict NAT or firewall rules may require a TURN relay server.';
    case 'expired':
      return 'This room has expired. Create a new room to continue.';
    case 'peer-left':
      return 'The other participant left the room.';
    default:
      return null;
  }
}
