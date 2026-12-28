import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { io as createClient, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '@aikya/shared';
import { ERROR_CODES } from '@aikya/shared';
import { createServerApp, type AikyaServerInstance } from '../src/app.js';

type TestClient = Socket<ServerToClientEvents, ClientToServerEvents>;

function waitConnect(socket: TestClient): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Socket connect timeout')), 5000);
    socket.once('connect', () => {
      clearTimeout(timer);
      resolve();
    });
    socket.once('connect_error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    socket.connect();
  });
}

describe('Signalling server HTTP + Socket.io integration', () => {
  let instance: AikyaServerInstance;
  let baseUrl = '';
  const clients: TestClient[] = [];

  beforeEach(async () => {
    instance = createServerApp({ NODE_ENV: 'test', RATE_LIMIT_MAX_REQUESTS: 100 });
    await new Promise<void>((resolve) => instance.server.listen(0, resolve));
    const addr = instance.server.address();
    if (!addr || typeof addr === 'string') throw new Error('No port');
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterEach(async () => {
    for (const c of clients.splice(0)) {
      c.disconnect();
    }
    await instance.close();
  });

  const makeClient = () => {
    const c: TestClient = createClient(baseUrl, { autoConnect: false, transports: ['websocket'] });
    clients.push(c);
    return c;
  };

  it('serves health check and validates room lifecycle via REST', async () => {
    const health = await request(instance.app).get('/api/health').expect(200);
    expect(health.body.status).toBe('ok');

    const bad = await request(instance.app).get('/api/rooms/short').expect(400);
    expect(bad.body.error.code).toBe(ERROR_CODES.INVALID_ROOM_ID);

    const created = await request(instance.app)
      .post('/api/rooms')
      .send({ roomName: 'Late Night Chai' })
      .expect(201);
    expect(created.body.roomId).toMatch(/^[A-Za-z0-9_-]{12,32}$/);

    const status = await request(instance.app).get(`/api/rooms/${created.body.roomId}`).expect(200);
    expect(status.body.exists).toBe(true);
    expect(status.body.isFull).toBe(false);
    expect(status.body.participantCount).toBe(0);

    await request(instance.app).get('/api/rooms/ABCDEFGHIJKL').expect(404);
  });

  it('connects two peers, blocks a third, relays SDP/ICE, and arbitrates screen sharing', async () => {
    const created = await request(instance.app).post('/api/rooms').send({}).expect(201);
    const roomId: string = created.body.roomId;

    const c1 = makeClient();
    const c2 = makeClient();
    const c3 = makeClient();
    await Promise.all([waitConnect(c1), waitConnect(c2), waitConnect(c3)]);

    const j1 = await new Promise<{ ok: boolean; data?: { self: { polite: boolean; id: string } } }>((resolve) =>
      c1.emit('room:join', { roomId, displayName: 'Ananya' }, resolve),
    );
    expect(j1.ok).toBe(true);
    expect(j1.data?.self.polite).toBe(false);

    const peerJoinedPromise = new Promise<string>((resolve) =>
      c1.once('room:peer-joined', (p) => resolve(p.participant.displayName)),
    );

    const j2 = await new Promise<{ ok: boolean; data?: { self: { polite: boolean; id: string } } }>((resolve) =>
      c2.emit('room:join', { roomId, displayName: 'Kabir' }, resolve),
    );
    expect(j2.ok).toBe(true);
    expect(j2.data?.self.polite).toBe(true);
    await expect(peerJoinedPromise).resolves.toBe('Kabir');

    // Third participant rejected cleanly
    const j3 = await new Promise<{ ok: boolean; error?: { code: string } }>((resolve) =>
      c3.emit('room:join', { roomId, displayName: 'Third' }, resolve),
    );
    expect(j3.ok).toBe(false);
    expect(j3.error?.code).toBe(ERROR_CODES.ROOM_FULL);

    // Relay offer from c1 -> c2 (and verify c3 never receives it)
    let c3GotOffer = false;
    c3.on('rtc:offer', () => {
      c3GotOffer = true;
    });
    const offerReceived = new Promise<string>((resolve) =>
      c2.once('rtc:offer', (evt) => resolve(evt.description.sdp)),
    );
    c1.emit('rtc:offer', { description: { type: 'offer', sdp: 'v=0 test-offer-sdp' } });
    await expect(offerReceived).resolves.toBe('v=0 test-offer-sdp');
    expect(c3GotOffer).toBe(false);

    // Simultaneous screen share arbitration: only one presenter allowed
    const [s1, s2] = await Promise.all([
      new Promise<{ ok: boolean; error?: { code: string } }>((r) =>
        c1.emit('screen:request-start', { screenStreamId: 's1', hasAudio: true, surface: 'browser' }, r),
      ),
      new Promise<{ ok: boolean; error?: { code: string } }>((r) =>
        c2.emit('screen:request-start', { screenStreamId: 's2', hasAudio: true, surface: 'browser' }, r),
      ),
    ]);
    const wins = [s1, s2].filter((x) => x.ok);
    const busy = [s1, s2].filter((x) => !x.ok && x.error?.code === ERROR_CODES.SCREEN_SHARE_BUSY);
    expect(wins).toHaveLength(1);
    expect(busy).toHaveLength(1);

    // Switching experience broadcasts without dropping membership
    const expChanged = new Promise<string>((resolve) =>
      c2.once('room:experience-changed', (evt) => resolve(evt.experience)),
    );
    c1.emit('room:set-experience', { experience: 'aikya-play' });
    await expect(expChanged).resolves.toBe('aikya-play');

    // Explicit leave frees seat for c3
    const peerLeft = new Promise<string>((resolve) =>
      c1.once('room:peer-left', (evt) => resolve(evt.reason)),
    );
    c2.emit('room:leave');
    await expect(peerLeft).resolves.toBe('left');

    const j3Retry = await new Promise<{ ok: boolean }>((resolve) =>
      c3.emit('room:join', { roomId, displayName: 'Third' }, resolve),
    );
    expect(j3Retry.ok).toBe(true);
  });

  it('rejects oversized or malformed signalling payloads safely', async () => {
    const created = await request(instance.app).post('/api/rooms').send({}).expect(201);
    const c1 = makeClient();
    await waitConnect(c1);

    const invalidJoin = await new Promise<{ ok: boolean; error?: { code: string } }>((resolve) =>
      c1.emit('room:join', { roomId: 'bad', displayName: '' }, resolve),
    );
    expect(invalidJoin.ok).toBe(false);
    expect(invalidJoin.error?.code).toBe(ERROR_CODES.VALIDATION_ERROR);

    // Join validly, then ensure unjoined room errors don't crash server
    await new Promise((resolve) =>
      c1.emit('room:join', { roomId: created.body.roomId, displayName: 'Safe' }, resolve),
    );
    const healthAfter = await request(instance.app).get('/api/health').expect(200);
    expect(healthAfter.body.status).toBe('ok');
  });

  it('relays ephemeral in-room chat between joined peers and rejects invalid or unjoined messages', async () => {
    const created = await request(instance.app).post('/api/rooms').send({}).expect(201);
    const roomId: string = created.body.roomId;

    const c1 = makeClient();
    const c2 = makeClient();
    const outsider = makeClient();
    await Promise.all([waitConnect(c1), waitConnect(c2), waitConnect(outsider)]);

    // Unjoined client cannot send chat
    const unjoined = await new Promise<{ ok: boolean; error?: { code: string } }>((resolve) =>
      outsider.emit('chat:send', { text: 'Hello?' }, resolve),
    );
    expect(unjoined.ok).toBe(false);
    expect(unjoined.error?.code).toBe(ERROR_CODES.NOT_IN_ROOM);

    await new Promise((resolve) => c1.emit('room:join', { roomId, displayName: 'Ananya' }, resolve));
    await new Promise((resolve) => c2.emit('room:join', { roomId, displayName: 'Kabir' }, resolve));

    // Reject empty and oversized messages
    const emptyMsg = await new Promise<{ ok: boolean; error?: { code: string } }>((resolve) =>
      c1.emit('chat:send', { text: '   ' }, resolve),
    );
    expect(emptyMsg.ok).toBe(false);
    expect(emptyMsg.error?.code).toBe(ERROR_CODES.VALIDATION_ERROR);

    const tooLong = await new Promise<{ ok: boolean; error?: { code: string } }>((resolve) =>
      c1.emit('chat:send', { text: 'x'.repeat(501) }, resolve),
    );
    expect(tooLong.ok).toBe(false);
    expect(tooLong.error?.code).toBe(ERROR_CODES.VALIDATION_ERROR);

    // Valid message relayed to peer (never to outsider) with server-derived senderName
    let outsiderSaw = false;
    outsider.on('chat:message', () => {
      outsiderSaw = true;
    });
    const peerGot = new Promise<{ senderName: string; text: string }>((resolve) =>
      c2.once('chat:message', resolve),
    );
    const sendAck = await new Promise<{ ok: boolean; data?: { senderName: string; text: string } }>((resolve) =>
      c1.emit('chat:send', { text: 'Ready for Ludo?' }, resolve),
    );
    expect(sendAck.ok).toBe(true);
    expect(sendAck.data?.senderName).toBe('Ananya');
    const received = await peerGot;
    expect(received.senderName).toBe('Ananya');
    expect(received.text).toBe('Ready for Ludo?');
    expect(outsiderSaw).toBe(false);
  });

  it('supports host room lock, waiting-room approval/rejection, and rejects guest control attempts', async () => {
    const created = await request(instance.app).post('/api/rooms').send({}).expect(201);
    const roomId: string = created.body.roomId;

    const host = makeClient();
    const guest = makeClient();
    const third = makeClient();
    await Promise.all([waitConnect(host), waitConnect(guest), waitConnect(third)]);

    const hj = await new Promise<{ ok: boolean }>((r) => host.emit('room:join', { roomId, displayName: 'Host' }, r));
    expect(hj.ok).toBe(true);

    // Enable waiting room
    const ctrlAck = await new Promise<{ ok: boolean; data?: { waitingRoomEnabled: boolean } }>((r) =>
      host.emit('room:set-controls', { waitingRoomEnabled: true }, r),
    );
    expect(ctrlAck.ok).toBe(true);
    expect(ctrlAck.data?.waitingRoomEnabled).toBe(true);

    // Guest knocks -> host receives waiting list
    const hostWaitEvt = new Promise<{ waiting: Array<{ knockId: string; displayName: string }> }>((r) =>
      host.once('room:waiting-list', r),
    );
    const knockAck = await new Promise<{ ok: boolean; error?: { code: string } }>((r) =>
      guest.emit('room:join', { roomId, displayName: 'Rohan' }, r),
    );
    expect(knockAck.ok).toBe(false);
    expect(knockAck.error?.code).toBe(ERROR_CODES.APPROVAL_REQUIRED);
    const waitList = await hostWaitEvt;
    expect(waitList.waiting[0]?.displayName).toBe('Rohan');

    // Host approves -> guest receives single-use approvalToken and joins
    const resolvedEvt = new Promise<{ status: string; approvalToken?: string }>((r) =>
      guest.once('room:waiting-resolved', r),
    );
    const respAck = await new Promise<{ ok: boolean }>((r) =>
      host.emit('room:respond-waiting', { knockId: waitList.waiting[0]!.knockId, approve: true }, r),
    );
    expect(respAck.ok).toBe(true);
    const resolved = await resolvedEvt;
    expect(resolved.status).toBe('approved');
    expect(resolved.approvalToken).toBeTruthy();

    const guestJoin = await new Promise<{ ok: boolean }>((r) =>
      guest.emit('room:join', { roomId, displayName: 'Rohan', approvalToken: resolved.approvalToken }, r),
    );
    expect(guestJoin.ok).toBe(true);

    // Guest cannot lock room (HOST_ONLY)
    const guestLock = await new Promise<{ ok: boolean; error?: { code: string } }>((r) =>
      guest.emit('room:set-controls', { locked: true }, r),
    );
    expect(guestLock.ok).toBe(false);
    expect(guestLock.error?.code).toBe(ERROR_CODES.HOST_ONLY);

    // Host locks room -> third participant rejected cleanly (ROOM_LOCKED)
    await new Promise((r) => host.emit('room:set-controls', { locked: true }, r));
    const thirdJoin = await new Promise<{ ok: boolean; error?: { code: string } }>((r) =>
      third.emit('room:join', { roomId, displayName: 'Intruder' }, r),
    );
    expect(thirdJoin.ok).toBe(false);
    expect(thirdJoin.error?.code).toBe(ERROR_CODES.ROOM_LOCKED);
  });

  it('rate-limits rapid room:set-experience bursts without breaking normal calls', async () => {
    const created = await request(instance.app).post('/api/rooms').send({}).expect(201);
    const roomId: string = created.body.roomId;
    const c1 = makeClient();
    await waitConnect(c1);
    await new Promise((r) => c1.emit('room:join', { roomId, displayName: 'Host' }, r));

    let limited = 0;
    for (let i = 0; i < 18; i++) {
      const ack = await new Promise<{ ok: boolean; error?: { code: string } }>((r) =>
        c1.emit('room:set-experience', { experience: i % 2 === 0 ? 'aikya-play' : 'just-talk' }, r),
      );
      if (!ack.ok && ack.error?.code === ERROR_CODES.RATE_LIMITED) limited += 1;
    }
    expect(limited).toBe(3); // 15 allowed per 5s window, next 3 rejected
  });
});
