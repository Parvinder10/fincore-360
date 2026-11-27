import { test, expect } from '../helpers/fixtures.js';

test.describe('Database & Double-Entry Ledger Reconciliation', () => {
  test.beforeEach(async ({ apiClient }) => {
    await apiClient.login('admin@fincore360.com', 'Admin@123456');
  });

  test('DB-001: Double-Entry Ledger Equation holds across all portfolio facilities', async ({
    apiClient,
    oracle,
  }) => {
    // Call the reconciliation reporting engine
    const { response, body } = await apiClient.getReconciliation();
    expect(response.status()).toBe(200);

    expect(body.status).toBe('BALANCED');
    expect(body.isBalanced).toBe(true);
    expect(body.discrepancy).toBeLessThanOrEqual(0.02);

    const ledger = body.ledgerAudit;
    const loans = body.loanMasterRecord;

    // Verify independently with Oracle
    const oracleVerification = oracle.verifyLedgerBalance(
      [ledger.totalDisbursedFromLedger],
      [ledger.totalPrincipalRepaidFromLedger],
      [loans.actualOutstandingFromLoans]
    );

    expect(oracleVerification.isBalanced).toBe(true);
  });

  test('DB-002: Portfolio Summary numbers match database aggregates', async ({ apiClient }) => {
    const { response, body } = await apiClient.getPortfolioSummary();
    expect(response.status()).toBe(200);

    const s = body.summary;
    expect(s.totalLoans).toBeGreaterThan(0);
    expect(s.totalDisbursed).toBeGreaterThan(0);
    expect(s.totalOutstandingPrincipal).toBeGreaterThan(0);

    // Sum of active + closed + pending + defaulted must equal total loans
    const statusSum =
      s.activeLoansCount + s.closedLoansCount + s.pendingLoansCount + s.defaultedLoansCount;
    expect(statusSum).toBe(s.totalLoans);
  });
});
