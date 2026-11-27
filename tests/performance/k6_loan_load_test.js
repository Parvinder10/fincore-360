import http from 'k6/http';
import { check, sleep } from 'k6';

/**
 * FINCORE 360 - Financial Engine Performance & Stress Test (k6)
 * 
 * Simulates concurrent loan officers and underwriters performing:
 * 1. User authentication
 * 2. High-volume reducing balance amortization calculations
 * 3. Portfolio summary and reconciliation reporting
 * 
 * Performance SLO Thresholds:
 * - 95% of API requests must complete in under 200ms
 * - HTTP failure rate must stay below 1%
 */

export const options = {
  stages: [
    { duration: '10s', target: 10 }, // Ramp-up to 10 VUs
    { duration: '20s', target: 20 }, // Sustain peak stress of 20 VUs
    { duration: '10s', target: 0 },  // Ramp-down
  ],
  thresholds: {
    http_req_duration: ['p(95)<200'], // 95% of requests < 200ms
    http_req_failed: ['rate<0.01'],    // Error rate < 1%
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:4000/api';

export default function () {
  // 1. Authenticate as Admin
  const loginPayload = JSON.stringify({
    email: 'admin@fincore360.com',
    password: 'Admin@123456',
  });

  const loginRes = http.post(`${BASE_URL}/auth/login`, loginPayload, {
    headers: { 'Content-Type': 'application/json' },
  });

  check(loginRes, {
    'login status is 200': (r) => r.status === 200,
    'jwt token present': (r) => JSON.parse(r.body).token !== undefined,
  });

  const token = JSON.parse(loginRes.body).token;
  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  // 2. High-Volume EMI Amortization Calculations
  const calcPayload = JSON.stringify({
    principalAmount: Math.floor(Math.random() * 50000) + 5000,
    annualInterestRate: 9.5,
    termMonths: 24,
    calculationMethod: 'REDUCING_BALANCE',
  });

  const calcRes = http.post(`${BASE_URL}/loans/calculate`, calcPayload, {
    headers: authHeaders,
  });

  check(calcRes, {
    'calc status is 200': (r) => r.status === 200,
    'emi calculated correctly': (r) => JSON.parse(r.body).monthlyEMI > 0,
    'schedule contains 24 installments': (r) => JSON.parse(r.body).schedulePreview.length === 24,
  });

  // 3. Query Double-Entry Ledger Reconciliation
  const reconRes = http.get(`${BASE_URL}/reports/reconciliation`, {
    headers: authHeaders,
  });

  check(reconRes, {
    'recon status is 200': (r) => r.status === 200,
    'ledger is balanced': (r) => JSON.parse(r.body).isBalanced === true,
  });

  sleep(1);
}
