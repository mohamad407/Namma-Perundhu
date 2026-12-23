// k6 load test: 500 simulated concurrent visitors.
// Target a STAGING or EMULATOR endpoint only. Never run this against production without approval.
//
// Run:  k6 run -e BASE_URL=https://your-staging.web.app -e FIRESTORE_BASE=https://firestore.googleapis.com/v1/projects/YOUR_PROJECT/databases/(default)/documents -e API_KEY=YOUR_WEB_API_KEY tests/load/k6-visit.js
import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:5000';
const FIRESTORE_BASE = __ENV.FIRESTORE_BASE || '';
const API_KEY = __ENV.API_KEY || '';
const ROUTE_ID = __ENV.ROUTE_ID || 'SAMPLE-R1';

export const options = {
  stages: [
    { duration: '1m', target: 100 },
    { duration: '2m', target: 500 },
    { duration: '3m', target: 500 },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    'http_req_duration{name:app-shell}': ['p(95)<1000'],
    'http_req_duration{name:timings-doc}': ['p(95)<800'],
  },
};

export default function () {
  // 1. The app shell (cached by the CDN and service worker on repeat visits)
  const shell = http.get(`${BASE_URL}/`, { tags: { name: 'app-shell' } });
  check(shell, { 'shell 200': (r) => r.status === 200 });

  // 2. One timetable document read, the same as a real visit's cold read
  if (FIRESTORE_BASE && API_KEY) {
    const res = http.get(`${FIRESTORE_BASE}/timings/${ROUTE_ID}?key=${API_KEY}`, { tags: { name: 'timings-doc' } });
    check(res, { 'timings 200': (r) => r.status === 200 || r.status === 404 });
  }

  sleep(Math.random() * 5 + 2);
}
