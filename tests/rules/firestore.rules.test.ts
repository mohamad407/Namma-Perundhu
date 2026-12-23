import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, Timestamp, updateDoc } from 'firebase/firestore';

// Run with: npm run test:rules  (starts the Firestore emulator automatically)
let env: RulesTestEnvironment;

const name = { ta: 'அ', en: 'A', hi: 'अ' };
const route = {
  name, from: name, to: name, active: true, order: 1,
  stopIds: ['s1', 's2'],
  stops: [
    { stopId: 's1', name, seq: 1 },
    { stopId: 's2', name, seq: 2 },
  ],
};

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-namma-perundhu',
    firestore: {
      rules: readFileSync('firestore/firestore.rules', 'utf8'),
      host: '127.0.0.1',
      port: 8080,
    },
  });
});

afterAll(async () => {
  await env.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'routes', 'r1'), route);
    await setDoc(doc(db, 'users', 'alice'), { lang: 'en', blocked: false, createdAt: Timestamp.now() });
    await setDoc(doc(db, 'users', 'bob'), { lang: 'en', blocked: true, createdAt: Timestamp.now() });
    await setDoc(doc(db, 'users', 'carol'), { lang: 'en', blocked: false, createdAt: Timestamp.now() });
    await setDoc(doc(db, 'admins', 'admin1'), { createdAt: Timestamp.now() });
    await setDoc(doc(db, 'photos', 'approved1'), {
      routeId: 'r1', stopId: 's1', url: 'https://res.cloudinary.com/x/a.jpg', publicId: 'a',
      bytes: 1000, format: 'jpg', status: 'approved', createdAt: Timestamp.now(), decidedAt: Timestamp.now(),
    });
    await setDoc(doc(db, 'photos', 'pending1'), {
      routeId: 'r1', stopId: 's1', url: 'https://res.cloudinary.com/x/b.jpg', publicId: 'b',
      bytes: 1000, format: 'jpg', status: 'pending', createdAt: Timestamp.now(), decidedAt: null,
    });
    await setDoc(doc(db, 'reports', 'seeded1'), {
      routeId: 'r1', stopId: 's1', tripId: 't1', busSeenAt: Timestamp.now(), createdAt: Timestamp.now(),
      uid: 'alice', status: 'valid', appVersion: '1.0.0',
    });
  });
});

const as = (uid?: string) => {
  const c = uid ? env.authenticatedContext(uid) : env.unauthenticatedContext();
  return c.firestore();
};

const freshReport = (overrides: Record<string, unknown> = {}) => ({
  routeId: 'r1',
  stopId: 's1',
  tripId: 't1',
  busSeenAt: Timestamp.fromDate(new Date(Date.now() - 60_000)),
  createdAt: serverTimestamp(),
  uid: 'alice',
  status: 'valid',
  appVersion: '1.0.0',
  ...overrides,
});

describe('public reference data', () => {
  it('anyone can read routes', async () => {
    await assertSucceeds(getDoc(doc(as(), 'routes', 'r1')));
  });
  it('anonymous users cannot write routes', async () => {
    await assertFails(setDoc(doc(as(), 'routes', 'r2'), route));
  });
  it('signed-in users cannot write routes', async () => {
    await assertFails(setDoc(doc(as('alice'), 'routes', 'r2'), route));
  });
  it('admins can write routes', async () => {
    await assertSucceeds(setDoc(doc(as('admin1'), 'routes', 'r2'), route));
  });
  it('default deny blocks unknown collections', async () => {
    await assertFails(setDoc(doc(as('alice'), 'secret', 'x'), { a: 1 }));
    await assertFails(getDoc(doc(as('alice'), 'secret', 'x')));
  });
});

describe('reports', () => {
  it('a signed-in, unblocked user can report a bus at a stop on the route', async () => {
    await assertSucceeds(setDoc(doc(collection(as('alice'), 'reports')), freshReport()));
  });
  it('rejects a stop that is not on the route', async () => {
    await assertFails(setDoc(doc(collection(as('alice'), 'reports')), freshReport({ stopId: 'nope' })));
  });
  it('rejects a bus-seen time older than 30 minutes (offline window)', async () => {
    await assertFails(
      setDoc(
        doc(collection(as('alice'), 'reports')),
        freshReport({ busSeenAt: Timestamp.fromDate(new Date(Date.now() - 2 * 86400_000)) }),
      ),
    );
  });
  it('rejects a bus-seen time in the future', async () => {
    await assertFails(
      setDoc(
        doc(collection(as('alice'), 'reports')),
        freshReport({ busSeenAt: Timestamp.fromDate(new Date(Date.now() + 3600_000)) }),
      ),
    );
  });
  it('rejects reports signed as someone else', async () => {
    await assertFails(setDoc(doc(collection(as('alice'), 'reports')), freshReport({ uid: 'carol' })));
  });
  it('rejects users who try to submit with a non-valid status', async () => {
    await assertFails(setDoc(doc(collection(as('alice'), 'reports')), freshReport({ status: 'removed' })));
  });
  it('rejects extra fields', async () => {
    await assertFails(setDoc(doc(collection(as('alice'), 'reports')), freshReport({ admin: true })));
  });
  it('blocked users cannot report', async () => {
    await assertFails(setDoc(doc(collection(as('bob'), 'reports')), freshReport({ uid: 'bob' })));
  });
  it('users cannot read reports, even their own', async () => {
    await assertFails(getDocs(collection(as('alice'), 'reports')));
  });
  it('anonymous users cannot read reports', async () => {
    await assertFails(getDocs(collection(as(), 'reports')));
  });
  it('admins can read reports', async () => {
    await assertSucceeds(getDocs(collection(as('admin1'), 'reports')));
  });
  it('the 10-minute cooldown is enforced', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await updateDoc(doc(ctx.firestore(), 'users', 'alice'), {
        lastReportAt: Timestamp.fromMillis(Date.now() - 60_000),
      });
    });
    await assertFails(setDoc(doc(collection(as('alice'), 'reports')), freshReport()));
  });
  it('the cooldown lets a report through after 10 minutes', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await updateDoc(doc(ctx.firestore(), 'users', 'alice'), {
        lastReportAt: Timestamp.fromMillis(Date.now() - 20 * 60_000),
      });
    });
    await assertSucceeds(setDoc(doc(collection(as('alice'), 'reports')), freshReport()));
  });
  it('users cannot change their own blocked flag', async () => {
    await assertFails(updateDoc(doc(as('alice'), 'users', 'alice'), { blocked: true }));
    await assertFails(updateDoc(doc(as('bob'), 'users', 'bob'), { blocked: false }));
  });
  it('admins can block a user', async () => {
    await assertSucceeds(updateDoc(doc(as('admin1'), 'users', 'carol'), { blocked: true }));
  });
});

describe('photos', () => {
  it('public can read approved photos only', async () => {
    await assertSucceeds(getDoc(doc(as(), 'photos', 'approved1')));
    await assertFails(getDoc(doc(as(), 'photos', 'pending1')));
  });
  it('a signed-in user can upload a pending photo under 200 KB via Cloudinary', async () => {
    await assertSucceeds(
      setDoc(doc(as('alice'), 'photos', 'new1'), {
        routeId: 'r1', stopId: 's1', url: 'https://res.cloudinary.com/x/new.jpg', publicId: 'new',
        bytes: 150_000, format: 'jpg', status: 'pending', createdAt: serverTimestamp(), decidedAt: null,
      }),
    );
  });
  it('rejects photos over 200 KB', async () => {
    await assertFails(
      setDoc(doc(as('alice'), 'photos', 'big1'), {
        routeId: 'r1', stopId: 's1', url: 'https://res.cloudinary.com/x/big.jpg', publicId: 'big',
        bytes: 300_000, format: 'jpg', status: 'pending', createdAt: serverTimestamp(), decidedAt: null,
      }),
    );
  });
  it('rejects uploads that are not from Cloudinary', async () => {
    await assertFails(
      setDoc(doc(as('alice'), 'photos', 'ext1'), {
        routeId: 'r1', stopId: 's1', url: 'https://evil.example/x.jpg', publicId: 'x',
        bytes: 1000, format: 'jpg', status: 'pending', createdAt: serverTimestamp(), decidedAt: null,
      }),
    );
  });
  it('users cannot self-approve a photo', async () => {
    await assertFails(
      setDoc(doc(as('alice'), 'photos', 'self1'), {
        routeId: 'r1', stopId: 's1', url: 'https://res.cloudinary.com/x/s.jpg', publicId: 's',
        bytes: 1000, format: 'jpg', status: 'approved', createdAt: serverTimestamp(), decidedAt: null,
      }),
    );
  });
  it('admins can approve a pending photo', async () => {
    await assertSucceeds(updateDoc(doc(as('admin1'), 'photos', 'pending1'), { status: 'approved', decidedAt: serverTimestamp() }));
  });
  it('uploader identity is readable by admins only', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'photos', 'pending1', 'private', 'meta'), { uid: 'alice' });
    });
    await assertFails(getDoc(doc(as(), 'photos', 'pending1', 'private', 'meta')));
    await assertFails(getDoc(doc(as('alice'), 'photos', 'pending1', 'private', 'meta')));
    await assertSucceeds(getDoc(doc(as('admin1'), 'photos', 'pending1', 'private', 'meta')));
  });
});

describe('admins and users', () => {
  it('a user can read only their own admin entry', async () => {
    await assertSucceeds(getDoc(doc(as('admin1'), 'admins', 'admin1')));
    await assertFails(getDoc(doc(as('alice'), 'admins', 'admin1')));
  });
  it('nobody can write to the admins roster from the client', async () => {
    await assertFails(setDoc(doc(as('alice'), 'admins', 'alice'), { createdAt: serverTimestamp() }));
    await assertFails(setDoc(doc(as('admin1'), 'admins', 'mallory'), { createdAt: serverTimestamp() }));
  });
  it('users can read their own profile but not others', async () => {
    await assertSucceeds(getDoc(doc(as('alice'), 'users', 'alice')));
    await assertFails(getDoc(doc(as('alice'), 'users', 'bob')));
  });
  it('stops are admin-only', async () => {
    await assertFails(getDocs(collection(as('alice'), 'stops')));
    await assertSucceeds(setDoc(doc(as('admin1'), 'stops', 's9'), { name, routeIds: ['r1'] }));
  });
});

// ---------- community buses and live sightings (added with the community features) ----------
describe('community buses', () => {
  const entry = (over: Record<string, unknown> = {}) => ({
    busNumber: 'TN-99', busName: 'Community bus', fromText: 'Katpadi', toText: 'Bagayam',
    departure: '06:30', days: 'daily', status: 'active', verified: false,
    addedBy: 'alice', createdAt: serverTimestamp(), ...over,
  });
  it('a signed-in, unblocked user can add an entry', async () => {
    await assertSucceeds(setDoc(doc(collection(as('alice'), 'communityBuses')), entry()));
  });
  it('anonymous users cannot read or add entries', async () => {
    await assertFails(getDocs(collection(as(), 'communityBuses')));
    await assertFails(setDoc(doc(collection(as(), 'communityBuses')), entry({ addedBy: 'x' })));
  });
  it('users cannot mark their own entry as verified', async () => {
    await assertFails(setDoc(doc(collection(as('alice'), 'communityBuses')), entry({ verified: true })));
  });
  it('users cannot add an entry in another user name', async () => {
    await assertFails(setDoc(doc(collection(as('alice'), 'communityBuses')), entry({ addedBy: 'mallory' })));
  });
  it('blocked users cannot add entries', async () => {
    await assertFails(setDoc(doc(collection(as('bob'), 'communityBuses')), entry({ addedBy: 'bob' })));
  });
  it('an invalid departure time is refused', async () => {
    await assertFails(setDoc(doc(collection(as('alice'), 'communityBuses')), entry({ departure: '6.30pm' })));
  });
  it('photos must come from Cloudinary and start pending', async () => {
    await assertFails(setDoc(doc(collection(as('alice'), 'communityBuses')),
      entry({ photoUrl: 'https://evil.example/x.jpg', photoStatus: 'pending' })));
    await assertSucceeds(setDoc(doc(collection(as('alice'), 'communityBuses')),
      entry({ photoUrl: 'https://res.cloudinary.com/x/y.jpg', photoStatus: 'pending' })));
  });
  it('only admins can verify or remove entries', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'communityBuses', 'c1'), entry({ addedBy: 'alice' }));
    });
    await assertFails(updateDoc(doc(as('alice'), 'communityBuses', 'c1'), { verified: true }));
    await assertSucceeds(updateDoc(doc(as('admin1'), 'communityBuses', 'c1'), { verified: true }));
  });
});

describe('live sightings', () => {
  const fix = (over: Record<string, unknown> = {}) => ({
    busNumber: 'TN01', lat: 12.9165, lng: 79.1325, accuracy: 20,
    reportedAt: serverTimestamp(),
    expiresAt: Timestamp.fromMillis(Date.now() + 14 * 60_000), ...over,
  });
  it('a signed-in user can share a position for at most 15 minutes', async () => {
    await assertSucceeds(setDoc(doc(collection(as('alice'), 'liveSightings')), fix()));
    await assertFails(setDoc(doc(collection(as('alice'), 'liveSightings')),
      fix({ expiresAt: Timestamp.fromMillis(Date.now() + 60 * 60_000) })));
  });
  it('coordinates outside the world are refused', async () => {
    await assertFails(setDoc(doc(collection(as('alice'), 'liveSightings')), fix({ lat: 123 })));
  });
  it('anonymous users cannot read positions', async () => {
    await assertFails(getDocs(collection(as(), 'liveSightings')));
  });
  it('the owner link is readable only by its owner', async () => {
    const id = 'ls1';
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'liveSightings', id), { busNumber: 'TN01', lat: 1, lng: 1, accuracy: 1, reportedAt: Timestamp.now(), expiresAt: Timestamp.fromMillis(Date.now() + 60_000) });
      await setDoc(doc(ctx.firestore(), 'liveSightings', id, 'private', 'owner'), { uid: 'alice' });
    });
    await assertSucceeds(getDoc(doc(as('alice'), 'liveSightings', id, 'private', 'owner')));
    await assertFails(getDoc(doc(as('bob'), 'liveSightings', id, 'private', 'owner')));
  });
  it('only the owner can move or delete a position', async () => {
    const id = 'ls2';
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'liveSightings', id), { busNumber: 'TN01', lat: 1, lng: 1, accuracy: 1, reportedAt: Timestamp.now(), expiresAt: Timestamp.fromMillis(Date.now() + 60_000) });
      await setDoc(doc(ctx.firestore(), 'liveSightings', id, 'private', 'owner'), { uid: 'alice' });
    });
    await assertFails(deleteDoc(doc(as('bob'), 'liveSightings', id)));
    await assertSucceeds(deleteDoc(doc(as('alice'), 'liveSightings', id)));
  });
});
