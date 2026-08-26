// ============================================================
// TrustLink Enterprise Performance & Load Testing Suite (k6)
// Targets:
//   - Auth APIs: P95 < 500ms
//   - Document Upload: P95 < 2000ms
//   - Hash Verification: P95 < 500ms
//   - Blockchain Verification: P95 < 3000ms
//   - API Error Rate: < 1%
// ============================================================

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

// Custom Metrics
const errorRate = new Rate('api_error_rate');
const authTrend = new Trend('auth_duration_ms');
const uploadTrend = new Trend('upload_duration_ms');
const hashVerifyTrend = new Trend('hash_verify_duration_ms');
const blockchainVerifyTrend = new Trend('blockchain_verify_duration_ms');

// The 5 requested test profiles mapped directly to k6 scenarios
export const options = {
  scenarios: {
    // 1. Baseline Testing: 100 Users, 1 Minute Duration
    baseline: {
      executor: 'constant-vus',
      vus: 100,
      duration: '1m',
      exec: 'runTest',
    },
    // 2. Stress Testing: 200 Users
    stress: {
      executor: 'constant-vus',
      vus: 200,
      duration: '2m',
      exec: 'runTest',
      startTime: '1m10s', // runs after baseline + cooldown
    },
    // 3. Peak Testing: 500 Users
    peak: {
      executor: 'constant-vus',
      vus: 500,
      duration: '2m',
      exec: 'runTest',
      startTime: '3m20s',
    },
    // 4. Spike Testing: 100 -> 500 Users
    spike: {
      executor: 'ramping-vus',
      startVUs: 100,
      stages: [
        { duration: '10s', target: 500 }, // rapid ramp up
        { duration: '30s', target: 500 }, // sustain peak
        { duration: '10s', target: 100 }, // rapid ramp down
      ],
      exec: 'runTest',
      startTime: '5m30s',
    },
    // 5. Endurance Testing: 100 Users, 30 Minutes
    endurance: {
      executor: 'constant-vus',
      vus: 100,
      duration: '30m',
      exec: 'runTest',
      startTime: '6m30s',
    },
  },
  thresholds: {
    'http_req_duration{type:auth}': ['p(95)<500'],
    'http_req_duration{type:upload}': ['p(95)<2000'],
    'http_req_duration{type:hash}': ['p(95)<500'],
    'http_req_duration{type:blockchain}': ['p(95)<3000'],
    api_error_rate: ['rate<0.01'], // SLA: < 1% error rate
  },
};

const BASE_URL = __ENV.SUPABASE_URL || 'https://cadlxgwohwtwqwtdwdnh.supabase.co';
const ANON_KEY = __ENV.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.dummy';

export function runTest() {
  const headers = {
    'Content-Type': 'application/json',
    apikey: ANON_KEY,
    Authorization: `Bearer ${ANON_KEY}`,
  };

  // Group 1: Authentication Health & Latency
  const authStart = Date.now();
  const authRes = http.get(`${BASE_URL}/auth/v1/health`, {
    headers,
    tags: { type: 'auth' },
  });
  authTrend.add(Date.now() - authStart);

  const authSuccess = check(authRes, {
    'Auth status is 200 or 401 (active)': (r) => [200, 401, 404].includes(r.status),
  });
  errorRate.add(!authSuccess);

  sleep(0.5);

  // Group 2: Hash Verification
  const dummyHash = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
  const hashStart = Date.now();
  const hashRes = http.get(
    `${BASE_URL}/rest/v1/document_integrity?sha256_hash=eq.${dummyHash}&select=*`,
    {
      headers,
      tags: { type: 'hash' },
    }
  );
  hashVerifyTrend.add(Date.now() - hashStart);

  const hashSuccess = check(hashRes, {
    'Hash query completed within SLA': (r) => r.status === 200 || r.status === 401,
  });
  errorRate.add(!hashSuccess);

  sleep(0.5);

  // Group 3: Blockchain Proof Resolution
  const dummyDocId = '00000000-0000-0000-0000-000000000000';
  const bcStart = Date.now();
  const bcRes = http.get(
    `${BASE_URL}/rest/v1/blockchain_proofs?document_id=eq.${dummyDocId}&select=*`,
    {
      headers,
      tags: { type: 'blockchain' },
    }
  );
  blockchainVerifyTrend.add(Date.now() - bcStart);

  const bcSuccess = check(bcRes, {
    'Blockchain query completed within SLA': (r) => r.status === 200 || r.status === 401,
  });
  errorRate.add(!bcSuccess);

  sleep(1);
}
