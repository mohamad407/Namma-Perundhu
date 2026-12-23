import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createHash } from 'node:crypto';
import { createApp, ALLOWED_FORMATS, UPLOAD_FOLDER } from '../src/app.js';

const TOKEN = 'a'.repeat(30);
const SECRET = 'test-secret-value';
const NOW = 1_700_000_000_000;

function makeApp(overrides: Partial<Parameters<typeof createApp>[0]> = {}) {
  return createApp({
    cloud: { cloudName: 'demo', apiKey: '123', apiSecret: SECRET },
    allowedOrigins: ['https://app.example'],
    verifyToken: async (t) => {
      if (t !== TOKEN) throw new Error('invalid');
      return { uid: 'alice' };
    },
    isBlocked: async () => false,
    now: () => NOW,
    rateLimits: { perUserLimit: 1000, perIpLimit: 1000 },
    ...overrides,
  });
}

const post = (app: ReturnType<typeof makeApp>) => request(app).post('/api/uploads/signature');

describe('POST /api/uploads/signature', () => {
  it('rejects requests with no token', async () => {
    const res = await post(makeApp());
    expect(res.status).toBe(401);
  });

  it('rejects malformed authorization headers', async () => {
    const res = await post(makeApp()).set('Authorization', 'Basic abc');
    expect(res.status).toBe(401);
  });

  it('rejects an invalid or revoked token', async () => {
    const res = await post(makeApp()).set('Authorization', `Bearer ${'b'.repeat(30)}`);
    expect(res.status).toBe(401);
  });

  it('refuses blocked accounts', async () => {
    const app = makeApp({ isBlocked: async () => true });
    const res = await post(app).set('Authorization', `Bearer ${TOKEN}`);
    expect(res.status).toBe(403);
  });

  it('returns 500 generically when the blocked check fails, without leaking detail', async () => {
    const app = makeApp({
      isBlocked: async () => {
        throw new Error('database password is xyz');
      },
    });
    const res = await post(app).set('Authorization', `Bearer ${TOKEN}`);
    expect(res.status).toBe(500);
    expect(JSON.stringify(res.body)).not.toContain('password');
  });

  it('returns a correctly signed, restricted upload signature and never the secret', async () => {
    const res = await post(makeApp()).set('Authorization', `Bearer ${TOKEN}`);
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body).toMatchObject({
      cloudName: 'demo',
      apiKey: '123',
      folder: UPLOAD_FOLDER,
      allowed_formats: ALLOWED_FORMATS,
      timestamp: Math.floor(NOW / 1000),
    });
    const expected = createHash('sha1')
      .update(`allowed_formats=${ALLOWED_FORMATS}&folder=${UPLOAD_FOLDER}&timestamp=${Math.floor(NOW / 1000)}${SECRET}`)
      .digest('hex');
    expect(res.body.signature).toBe(expected);
    expect(JSON.stringify(res.body)).not.toContain(SECRET);
    expect(res.body.upload_preset).toBeUndefined();
  });

  it('enforces the per-user rate limit', async () => {
    const app = makeApp({ rateLimits: { perUserLimit: 2, perIpLimit: 1000 } });
    const headers = { Authorization: `Bearer ${TOKEN}` };
    expect((await post(app).set(headers)).status).toBe(200);
    expect((await post(app).set(headers)).status).toBe(200);
    expect((await post(app).set(headers)).status).toBe(429);
  });

  it('does not send CORS allow headers to an unlisted browser origin', async () => {
    const res = await post(makeApp()).set('Origin', 'https://evil.example').set('Authorization', `Bearer ${TOKEN}`);
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('echoes an allow-listed origin', async () => {
    const res = await post(makeApp()).set('Origin', 'https://app.example').set('Authorization', `Bearer ${TOKEN}`);
    expect(res.headers['access-control-allow-origin']).toBe('https://app.example');
  });

  it('rejects oversized JSON bodies without a stack trace', async () => {
    const res = await request(makeApp())
      .post('/api/uploads/signature')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ junk: 'x'.repeat(20_000) }));
    expect(res.status).toBe(413);
    expect(res.text).not.toContain('at ');
  });
});

describe('GET /api/health', () => {
  it('reports ok without authentication', async () => {
    const res = await request(makeApp()).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });
});

describe('POST /api/admin/sync', () => {
  const call = (emailVerified: boolean, email: string) =>
    request(
      makeApp({
        verifyToken: async () => ({ uid: 'alice', email, emailVerified }),
        adminEmails: ['boss@example.com'],
        syncAdmin: async (_uid, listed) => listed,
      }),
    )
      .post('/api/admin/sync')
      .set('Authorization', `Bearer ${TOKEN}`);

  it('grants a listed, verified email', async () => {
    expect((await call(true, 'Boss@example.com')).body).toEqual({ isAdmin: true });
  });
  it('refuses unlisted or unverified emails', async () => {
    expect((await call(true, 'other@example.com')).body).toEqual({ isAdmin: false });
    expect((await call(false, 'boss@example.com')).body).toEqual({ isAdmin: false });
  });
});
