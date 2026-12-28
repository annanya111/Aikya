import { afterEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createServerApp, type AikyaServerInstance } from '../src/app.js';
import { InMemoryPersistenceRepository } from '../src/services/persistence/inMemoryPersistence.js';
import type { TokenVerifier } from '../src/middleware/auth.js';

/**
 * MOCKED persistence & authentication integration tests.
 * Uses InMemoryPersistenceRepository + deterministic fake token verifier.
 * Does NOT verify live Supabase PostgreSQL connectivity or live RLS enforcement.
 */
describe('Phase 4.5 Persistence, Auth & Our Space API (Mocked Repository)', () => {
  let instance: AikyaServerInstance | null = null;

  const USER_A = '11111111-1111-4111-8111-111111111111';
  const USER_B = '22222222-2222-4222-8222-222222222222';
  const USER_C = '33333333-3333-4333-8333-333333333333';

  const makeVerifier = (): TokenVerifier => async (token) => {
    if (token === 'tok-a') return { id: USER_A };
    if (token === 'tok-b') return { id: USER_B };
    if (token === 'tok-c') return { id: USER_C };
    return null;
  };

  const setup = () => {
    const repo = new InMemoryPersistenceRepository();
    repo.seedUser({ id: USER_A, username: 'ananya', displayName: 'Ananya' });
    repo.seedUser({ id: USER_B, username: 'rohan', displayName: 'Rohan' });
    repo.seedUser({ id: USER_C, username: 'meera', displayName: 'Meera' });
    instance = createServerApp({ NODE_ENV: 'test', RATE_LIMIT_MAX_REQUESTS: 500 }, undefined, {
      persistence: repo,
      tokenVerifier: makeVerifier(),
    });
    return { app: instance.app, repo };
  };

  afterEach(async () => {
    if (instance) {
      await instance.close();
      instance = null;
    }
  });

  it('keeps guest rooms working and returns 503 for account routes when Supabase is unconfigured', async () => {
    instance = createServerApp({ NODE_ENV: 'test', RATE_LIMIT_MAX_REQUESTS: 500 }, undefined, {
      persistence: null,
      tokenVerifier: null,
    });

    const statusRes = await request(instance.app).get('/api/persistence/status');
    expect(statusRes.status).toBe(200);
    expect(statusRes.body).toEqual({ configured: false, mode: 'unconfigured' });

    const roomRes = await request(instance.app).post('/api/rooms').send({ roomName: 'Guest Room' });
    expect(roomRes.status).toBe(201);
    expect(roomRes.body.roomId).toBeTruthy();

    const acctRes = await request(instance.app).get('/api/account/profile');
    expect(acctRes.status).toBe(503);
    expect(acctRes.body.error.code).toBe('PERSISTENCE_UNCONFIGURED');
  });

  it('rejects unauthenticated and invalid-token requests with 401', async () => {
    const { app } = setup();
    const missing = await request(app).get('/api/account/profile');
    expect(missing.status).toBe(401);

    const bad = await request(app).get('/api/account/profile').set('Authorization', 'Bearer expired-token');
    expect(bad.status).toBe(401);
  });

  it('updates own profile, enforces username uniqueness, and avoids exposing emails in search', async () => {
    const { app } = setup();

    const own = await request(app).get('/api/account/profile').set('Authorization', 'Bearer tok-a');
    expect(own.status).toBe(200);
    expect(own.body.profile.username).toBe('ananya');

    const conflict = await request(app)
      .patch('/api/account/profile')
      .set('Authorization', 'Bearer tok-a')
      .send({ username: 'rohan' });
    expect(conflict.status).toBe(409);

    const updated = await request(app)
      .patch('/api/account/profile')
      .set('Authorization', 'Bearer tok-a')
      .send({ displayName: 'Ananya K', bio: 'Tea & board games' });
    expect(updated.status).toBe(200);
    expect(updated.body.profile.displayName).toBe('Ananya K');

    const search = await request(app)
      .get('/api/account/people/search?q=ro')
      .set('Authorization', 'Bearer tok-a');
    expect(search.status).toBe(200);
    expect(search.body.results).toHaveLength(1);
    expect(search.body.results[0]).not.toHaveProperty('email');
  });

  it('validates friendships: rejects self-add, duplicates, unauthorised accept, and supports blocking', async () => {
    const { app } = setup();

    const selfReq = await request(app)
      .post('/api/account/friends/requests')
      .set('Authorization', 'Bearer tok-a')
      .send({ recipientId: USER_A });
    expect(selfReq.status).toBe(400);

    const sendRes = await request(app)
      .post('/api/account/friends/requests')
      .set('Authorization', 'Bearer tok-a')
      .send({ recipientId: USER_B });
    expect(sendRes.status).toBe(201);
    const fid = sendRes.body.friendship.id as string;

    // Reverse duplicate rejected
    const dup = await request(app)
      .post('/api/account/friends/requests')
      .set('Authorization', 'Bearer tok-b')
      .send({ recipientId: USER_A });
    expect(dup.status).toBe(409);

    // Requester cannot self-accept
    const badAccept = await request(app)
      .patch(`/api/account/friends/${fid}`)
      .set('Authorization', 'Bearer tok-a')
      .send({ action: 'accept' });
    expect(badAccept.status).toBe(403);

    // Recipient accepts
    const okAccept = await request(app)
      .patch(`/api/account/friends/${fid}`)
      .set('Authorization', 'Bearer tok-b')
      .send({ action: 'accept' });
    expect(okAccept.status).toBe(200);
    expect(okAccept.body.friendship.status).toBe('accepted');

    // Block prevents future requests
    await request(app)
      .patch(`/api/account/friends/${fid}`)
      .set('Authorization', 'Bearer tok-b')
      .send({ action: 'block' });
    const blockedRetry = await request(app)
      .post('/api/account/friends/requests')
      .set('Authorization', 'Bearer tok-a')
      .send({ recipientId: USER_B });
    expect(blockedRetry.status).toBe(403);
  });

  it('enforces Our Space privacy, max 2 members, optimistic note conflicts (409), and leave access revocation', async () => {
    const { app } = setup();

    const created = await request(app)
      .post('/api/account/spaces')
      .set('Authorization', 'Bearer tok-a')
      .send({ name: 'Sunday Chai' });
    expect(created.status).toBe(201);
    const spaceId = created.body.space.id as string;

    // Non-member C blocked from reading space
    const forbidden = await request(app)
      .get(`/api/account/spaces/${spaceId}`)
      .set('Authorization', 'Bearer tok-c');
    expect(forbidden.status).toBe(403);

    // Invite B, accept
    const inv = await request(app)
      .post(`/api/account/spaces/${spaceId}/invitations`)
      .set('Authorization', 'Bearer tok-a')
      .send({ invitedUserId: USER_B });
    expect(inv.status).toBe(201);

    const accept = await request(app)
      .post(`/api/account/spaces/invitations/${inv.body.invitation.id}/respond`)
      .set('Authorization', 'Bearer tok-b')
      .send({ accept: true });
    expect(accept.status).toBe(200);

    // Cannot invite third member C (max 2 members)
    const fullInv = await request(app)
      .post(`/api/account/spaces/${spaceId}/invitations`)
      .set('Authorization', 'Bearer tok-a')
      .send({ invitedUserId: USER_C });
    expect(fullInv.status).toBe(409);

    // Optimistic concurrency on shared notes
    const noteRes = await request(app)
      .post(`/api/account/spaces/${spaceId}/notes`)
      .set('Authorization', 'Bearer tok-a')
      .send({ title: 'Movie Night', content: 'Watch something cosy' });
    expect(noteRes.status).toBe(201);
    const noteId = noteRes.body.note.id as string;

    const edit1 = await request(app)
      .patch(`/api/account/spaces/${spaceId}/notes/${noteId}`)
      .set('Authorization', 'Bearer tok-b')
      .send({ content: 'Updated by Rohan', expectedVersion: 1 });
    expect(edit1.status).toBe(200);
    expect(edit1.body.note.version).toBe(2);

    const staleEdit = await request(app)
      .patch(`/api/account/spaces/${spaceId}/notes/${noteId}`)
      .set('Authorization', 'Bearer tok-a')
      .send({ content: 'Stale write', expectedVersion: 1 });
    expect(staleEdit.status).toBe(409);

    // Bucket list CRUD
    const item = await request(app)
      .post(`/api/account/spaces/${spaceId}/bucket-list`)
      .set('Authorization', 'Bearer tok-a')
      .send({ title: 'Learn chess together', description: '' });
    expect(item.status).toBe(201);
    const done = await request(app)
      .patch(`/api/account/spaces/${spaceId}/bucket-list/${item.body.item.id}`)
      .set('Authorization', 'Bearer tok-b')
      .send({ isCompleted: true });
    expect(done.status).toBe(200);
    expect(done.body.item.isCompleted).toBe(true);

    // Leave revokes access immediately
    const leave = await request(app)
      .post(`/api/account/spaces/${spaceId}/leave`)
      .set('Authorization', 'Bearer tok-b');
    expect(leave.status).toBe(204);

    const afterLeave = await request(app)
      .get(`/api/account/spaces/${spaceId}`)
      .set('Authorization', 'Bearer tok-b');
    expect(afterLeave.status).toBe(403);
  });

  it('deduplicates completed game results and derives personal stats cleanly', async () => {
    const { app, repo } = setup();

    const payload = {
      sessionRef: 'g_idemp_001',
      gameSlug: 'ludo' as const,
      rulesVersion: '1.0.0',
      startedAt: '2026-12-21T10:00:00.000Z',
      completedAt: '2026-12-21T10:12:00.000Z',
      durationSeconds: 720,
      isDraw: false,
      winnerParticipantRef: 'p-a',
      participants: [
        { userId: USER_A, participantReference: 'p-a', role: 'seat_0' as const, score: 4, result: 'win' as const },
        { userId: USER_B, participantReference: 'p-b', role: 'seat_1' as const, score: 2, result: 'loss' as const },
      ] as [
        { userId: string | null; participantReference: string; role: 'seat_0' | 'seat_1'; score: number; result: 'win' | 'loss' | 'draw' | 'completed' },
        { userId: string | null; participantReference: string; role: 'seat_0' | 'seat_1'; score: number; result: 'win' | 'loss' | 'draw' | 'completed' },
      ],
    };

    const first = await repo.recordCompletedGame(payload);
    const second = await repo.recordCompletedGame(payload);
    expect(first).toEqual({ persisted: true, duplicate: false });
    expect(second).toEqual({ persisted: true, duplicate: true });

    const historyRes = await request(app).get('/api/account/history').set('Authorization', 'Bearer tok-a');
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.history).toHaveLength(1);
    expect(historyRes.body.history[0].gameSlug).toBe('ludo');

    const statsRes = await request(app).get('/api/account/stats').set('Authorization', 'Bearer tok-a');
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.stats).toMatchObject({ totalMatches: 1, wins: 1, losses: 0, draws: 0 });
  });

  it('handles database failure gracefully without crashing and supports account deletion', async () => {
    const { app, repo } = setup();
    repo.simulateWriteFailure = true;

    await expect(
      repo.recordCompletedGame({
        sessionRef: 'g_fail_001',
        gameSlug: 'chess',
        rulesVersion: '1.0.0',
        startedAt: '2026-12-21T10:00:00.000Z',
        completedAt: '2026-12-21T10:05:00.000Z',
        durationSeconds: 300,
        isDraw: true,
        winnerParticipantRef: null,
        participants: [
          { userId: USER_A, participantReference: 'p-a', role: 'seat_0', score: 1, result: 'draw' },
          { userId: USER_B, participantReference: 'p-b', role: 'seat_1', score: 1, result: 'draw' },
        ],
      }),
    ).rejects.toThrow();

    const del = await request(app).delete('/api/account/me').set('Authorization', 'Bearer tok-a');
    expect(del.status).toBe(204);

    const afterDel = await request(app).get('/api/account/profile').set('Authorization', 'Bearer tok-a');
    expect(afterDel.status).toBe(404);
  });
});
