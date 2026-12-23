import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { cloudinarySignature } from './signature.js';

export const UPLOAD_FOLDER = 'namma-perundhu';
export const ALLOWED_FORMATS = 'jpg,png,webp';

export interface AppDeps {
  /** Verifies a Firebase ID token and returns the uid. Must reject invalid, expired or revoked tokens. */
  verifyToken: (idToken: string) => Promise<{ uid: string; email?: string; emailVerified?: boolean }>;
  adminEmails?: string[];
  /** Grants or removes env-managed admin rights and returns whether the user is an admin. */
  syncAdmin?: (uid: string, listed: boolean) => Promise<boolean>;
  /** True when the user's account is blocked. */
  isBlocked: (uid: string) => Promise<boolean>;
  cloud: { cloudName: string; apiKey: string; apiSecret: string };
  allowedOrigins: string[];
  now?: () => number;
  /** Set false in tests that exercise the rate limiter on their own. */
  rateLimits?: { perUserLimit: number; perIpLimit: number };
}

type AuthedRequest = Request & { uid?: string; verifiedEmail?: string };

export function createApp(deps: AppDeps) {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(
    cors({
      origin: (origin, cb) => {
        // Requests with no Origin (server-to-server, curl) are allowed; browsers must match the allow-list.
        if (!origin) return cb(null, true);
        cb(null, deps.allowedOrigins.includes(origin) ? origin : false);
      },
      methods: ['POST', 'GET'],
    }),
  );
  app.use(express.json({ limit: '10kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  const perIp = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: deps.rateLimits?.perIpLimit ?? 200,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
  });
  const perUser = rateLimit({
    windowMs: 10 * 60 * 1000,
    limit: deps.rateLimits?.perUserLimit ?? 20,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: (req) => (req as AuthedRequest).uid ?? 'anonymous',
  });

  async function requireUser(req: AuthedRequest, res: Response, next: NextFunction) {
    const m = /^Bearer ([A-Za-z0-9._-]{20,4096})$/.exec(req.headers.authorization ?? '');
    if (!m) {
      res.status(401).json({ error: 'unauthenticated' });
      return;
    }
    let uid: string;
    try {
      const who = await deps.verifyToken(m[1]);
      uid = who.uid;
      if (who.emailVerified && who.email) req.verifiedEmail = who.email.toLowerCase();
    } catch {
      res.status(401).json({ error: 'unauthenticated' });
      return;
    }
    try {
      if (await deps.isBlocked(uid)) {
        res.status(403).json({ error: 'forbidden' });
        return;
      }
    } catch {
      res.status(500).json({ error: 'server_error' });
      return;
    }
    req.uid = uid;
    next();
  }

  app.post('/api/uploads/signature', perIp, requireUser, perUser, (_req, res) => {
    const timestamp = Math.floor((deps.now?.() ?? Date.now()) / 1000);
    const params = { allowed_formats: ALLOWED_FORMATS, folder: UPLOAD_FOLDER, timestamp };
    res.set('Cache-Control', 'no-store');
    res.json({
      cloudName: deps.cloud.cloudName,
      apiKey: deps.cloud.apiKey,
      ...params,
      signature: cloudinarySignature(params, deps.cloud.apiSecret),
    });
  });

  app.post('/api/admin/sync', perIp, requireUser, perUser, async (req: AuthedRequest, res, next) => {
    try {
      const listed = Boolean(req.verifiedEmail && deps.adminEmails?.includes(req.verifiedEmail));
      const isAdmin = (await deps.syncAdmin?.(req.uid!, listed)) ?? false;
      res.set('Cache-Control', 'no-store');
      res.json({ isAdmin });
    } catch (e) {
      next(e);
    }
  });

  app.use((_req, res) => {
    res.status(404).json({ error: 'not_found' });
  });

  // Generic error handler: never returns stack traces or internal messages.
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status = (err as { status?: number }).status === 413 ? 413 : 500;
    res.status(status).json({ error: status === 413 ? 'payload_too_large' : 'server_error' });
  });

  return app;
}
