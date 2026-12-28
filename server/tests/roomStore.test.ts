import { describe, expect, it } from 'vitest';
import { InMemoryRoomStore } from '../src/rooms/inMemoryRoomStore.js';
import { ERROR_CODES } from '@aikya/shared';

describe('InMemoryRoomStore', () => {
  it('creates rooms with unique CSPRNG IDs and enforces 2-participant cap', () => {
    const store = new InMemoryRoomStore(60_000, 5_000);
    const r1 = store.createRoom('Evening tea');
    const r2 = store.createRoom('Study');
    expect(r1.roomId).not.toBe(r2.roomId);
    expect(r1.roomName).toBe('Evening tea');

    const j1 = store.joinRoom({ roomId: r1.roomId, socketId: 's1', displayName: 'Asha' });
    expect(j1.ok).toBe(true);
    if (!j1.ok) return;
    expect(j1.participant.role).toBe('host');
    expect(j1.participant.polite).toBe(false);

    const j2 = store.joinRoom({ roomId: r1.roomId, socketId: 's2', displayName: 'Rohan' });
    expect(j2.ok).toBe(true);
    if (!j2.ok) return;
    expect(j2.participant.role).toBe('guest');
    expect(j2.participant.polite).toBe(true);

    const j3 = store.joinRoom({ roomId: r1.roomId, socketId: 's3', displayName: 'Intruder' });
    expect(j3.ok).toBe(false);
    if (j3.ok) return;
    expect(j3.code).toBe(ERROR_CODES.ROOM_FULL);
  });

  it('rejects expired and unknown rooms cleanly', () => {
    const store = new InMemoryRoomStore(1_000, 500);
    const now = 10_000;
    const r = store.createRoom(undefined, now);

    const missing = store.joinRoom({ roomId: 'nonexistentRoomId', socketId: 's1', displayName: 'A', now });
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.code).toBe(ERROR_CODES.ROOM_NOT_FOUND);

    const expired = store.joinRoom({ roomId: r.roomId, socketId: 's1', displayName: 'A', now: now + 1_500 });
    expect(expired.ok).toBe(false);
    if (!expired.ok) expect(expired.code).toBe(ERROR_CODES.ROOM_EXPIRED);
  });

  it('enforces atomic single active screen-sharing presenter and releases on stop/leave', () => {
    const store = new InMemoryRoomStore(60_000, 5_000);
    const room = store.createRoom();
    const p1 = store.joinRoom({ roomId: room.roomId, socketId: 's1', displayName: 'Asha' });
    const p2 = store.joinRoom({ roomId: room.roomId, socketId: 's2', displayName: 'Rohan' });
    if (!p1.ok || !p2.ok) throw new Error('Join failed');

    const start1 = store.requestStartScreenShare(room.roomId, p1.participant.id, 'scr-1', true, 'browser');
    expect(start1.ok).toBe(true);

    // Simultaneous attempt by second peer is rejected cleanly
    const start2 = store.requestStartScreenShare(room.roomId, p2.participant.id, 'scr-2', true, 'browser');
    expect(start2.ok).toBe(false);
    if (!start2.ok) expect(start2.code).toBe(ERROR_CODES.SCREEN_SHARE_BUSY);

    // Non-presenter cannot stop presenter's share
    const wrongStop = store.stopScreenShare(room.roomId, p2.participant.id);
    expect(wrongStop.ok).toBe(false);
    if (!wrongStop.ok) expect(wrongStop.code).toBe(ERROR_CODES.NOT_PRESENTER);

    // Presenter leaving resets share cleanly
    const leaveRes = store.leaveRoom(room.roomId, p1.participant.id);
    expect(leaveRes.screenReset).toBe(true);
    expect(store.getRoom(room.roomId)?.screenShare.active).toBe(false);
  });

  it('restores participant identity on reconnect inside grace window and evicts afterwards', () => {
    const store = new InMemoryRoomStore(60_000, 2_000);
    const now = 5_000;
    const room = store.createRoom(undefined, now);
    const j1 = store.joinRoom({ roomId: room.roomId, socketId: 's1', displayName: 'Asha', now });
    if (!j1.ok) throw new Error('Join failed');

    store.markDisconnected(room.roomId, j1.participant.id, now + 100);

    const rej = store.joinRoom({
      roomId: room.roomId,
      socketId: 's1-new',
      displayName: 'Asha',
      reconnectToken: j1.reconnectToken,
      now: now + 1_000,
    });
    expect(rej.ok).toBe(true);
    if (!rej.ok) return;
    expect(rej.reconnected).toBe(true);
    expect(rej.participant.id).toBe(j1.participant.id);
    expect(rej.participant.socketId).toBe('s1-new');

    // Disconnect again and exceed grace window
    store.markDisconnected(room.roomId, j1.participant.id, now + 2_000);
    const cleanup = store.cleanupExpired(now + 4_500);
    expect(cleanup.evictedParticipants).toHaveLength(1);
    expect(store.getRoom(room.roomId, now + 4_500)?.participants.size).toBe(0);
  });

  it('enforces host-only room lock while permitting valid reconnect tokens', () => {
    const store = new InMemoryRoomStore(60_000, 5_000);
    const room = store.createRoom();
    const host = store.joinRoom({ roomId: room.roomId, socketId: 'h1', displayName: 'Host' });
    if (!host.ok) throw new Error('Host join failed');

    // Lock room as host
    const lockRes = store.setRoomControls(room.roomId, host.participant.id, { locked: true });
    expect(lockRes.ok).toBe(true);
    expect(store.getPublicStatus(room.roomId).locked).toBe(true);

    // New unauthorized participant rejected
    const blocked = store.joinRoom({ roomId: room.roomId, socketId: 'g1', displayName: 'Newcomer' });
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.code).toBe(ERROR_CODES.ROOM_LOCKED);

    // Host can still reconnect with valid reconnectToken even when locked
    store.markDisconnected(room.roomId, host.participant.id);
    const reconnected = store.joinRoom({
      roomId: room.roomId,
      socketId: 'h2',
      displayName: 'Host',
      reconnectToken: host.reconnectToken,
    });
    expect(reconnected.ok).toBe(true);
    if (reconnected.ok) expect(reconnected.reconnected).toBe(true);

    // Unlock allows guest; guest cannot toggle room controls
    store.setRoomControls(room.roomId, host.participant.id, { locked: false });
    const guest = store.joinRoom({ roomId: room.roomId, socketId: 'g2', displayName: 'Guest' });
    expect(guest.ok).toBe(true);
    if (!guest.ok) return;

    const guestLock = store.setRoomControls(room.roomId, guest.participant.id, { locked: true });
    expect(guestLock.ok).toBe(false);
    if (!guestLock.ok) expect(guestLock.code).toBe(ERROR_CODES.HOST_ONLY);
  });

  it('handles waiting-room knocks, deduplication, single-use grants, expiry, and host leave', () => {
    const store = new InMemoryRoomStore(120_000, 5_000);
    const now = Date.now();
    const room = store.createRoom(undefined, now);
    const host = store.joinRoom({ roomId: room.roomId, socketId: 'h1', displayName: 'Host', now });
    if (!host.ok) throw new Error('Host join failed');

    const ctrl = store.setRoomControls(room.roomId, host.participant.id, { waitingRoomEnabled: true });
    expect(ctrl.ok).toBe(true);

    // Guest knocks twice rapidly -> deduplicated
    const k1 = store.joinRoom({ roomId: room.roomId, socketId: 'g1', displayName: 'Meera', now });
    const k2 = store.joinRoom({ roomId: room.roomId, socketId: 'g1', displayName: 'Meera', now: now + 50 });
    expect(k1.ok).toBe(false);
    expect(k2.ok).toBe(false);
    if (k1.ok || !k1.waiting || k2.ok || !k2.waiting) throw new Error('Expected waiting');
    expect(k2.knock.knockId).toBe(k1.knock.knockId);
    expect(store.getWaitingList(room.roomId, now)).toHaveLength(1);

    // Host approves -> single-use approvalToken admits guest once
    const approve = store.respondWaiting(room.roomId, host.participant.id, k1.knock.knockId, true, now + 100);
    expect(approve.ok && approve.approved).toBe(true);
    if (!approve.ok || !approve.approved) return;

    const admitted = store.joinRoom({
      roomId: room.roomId,
      socketId: 'g1',
      displayName: 'Meera',
      approvalToken: approve.approvalToken,
      now: now + 150,
    });
    expect(admitted.ok).toBe(true);

    // Reusing single-use token fails (room now full AND token consumed)
    const reused = store.joinRoom({
      roomId: room.roomId,
      socketId: 'g2',
      displayName: 'Copycat',
      approvalToken: approve.approvalToken,
      now: now + 200,
    });
    expect(reused.ok).toBe(false);

    // Guest leaves; new knock expires after 60s
    if (admitted.ok) store.leaveRoom(room.roomId, admitted.participant.id);
    const expKnock = store.joinRoom({ roomId: room.roomId, socketId: 'g3', displayName: 'Late', now: now + 300 });
    expect(!expKnock.ok && expKnock.waiting).toBe(true);
    const cleaned = store.cleanupExpired(now + 61_000);
    expect(cleaned.expiredWaiting).toHaveLength(1);

    // Host leaving clears pending waiting queue
    const leaveKnock = store.joinRoom({ roomId: room.roomId, socketId: 'g4', displayName: 'Waiter', now: now + 62_000 });
    expect(!leaveKnock.ok && leaveKnock.waiting).toBe(true);
    const hostLeave = store.leaveRoom(room.roomId, host.participant.id);
    expect(hostLeave.droppedWaiting).toHaveLength(1);
    expect(store.getWaitingList(room.roomId, now + 62_500)).toHaveLength(0);
  });
});
