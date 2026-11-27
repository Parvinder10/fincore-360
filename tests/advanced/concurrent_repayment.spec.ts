import { test, expect } from '../helpers/fixtures.js';

test.describe('Advanced Testing — Concurrent Repayment & Race Condition Guard', () => {
  test('ADV-001: Concurrent repayment simulation maintains ledger consistency and optimistic lock', async ({
    apiClient,
  }) => {
    await apiClient.login('admin@fincore360.com', 'Admin@123456');

    // Retrieve active loan
    const { body: loansRes } = await apiClient.getLoans('ACTIVE');
    const targetLoan = loansRes.data[0];

    // Fire 3 simultaneous repayments concurrently with unique idempotency keys
    const requests = [1, 2, 3].map((i) =>
      apiClient.processRepayment({
        loanId: targetLoan.id,
        amount: 50.0,
        paymentMethod: 'INTERNAL_TRANSFER',
        idempotencyKey: `CONCURRENT-RACE-${i}-${Date.now()}`,
        referenceNote: `Concurrent test thread #${i}`,
      })
    );

    const results = await Promise.all(requests);

    // Filter statuses
    const successfulResponses = results.filter((r) => r.response.status() === 200);
    const conflictResponses = results.filter((r) => r.response.status() === 409);

    console.log(
      `[Concurrency Test] 3 concurrent requests: ${successfulResponses.length} succeeded, ${conflictResponses.length} locked/handled.`
    );

    // At least one transaction must succeed
    expect(successfulResponses.length).toBeGreaterThanOrEqual(1);

    // Fetch the updated loan master record
    const { body: updatedLoanRes } = await apiClient.getLoan(targetLoan.id);
    const updatedLoan = updatedLoanRes.loan;

    // Verify optimistic locking version incremented properly
    expect(updatedLoan.version).toBeGreaterThan(targetLoan.version);

    // Verify ledger reconciliation remains balanced
    const { body: reconRes } = await apiClient.getReconciliation();
    expect(reconRes.isBalanced).toBe(true);
  });
});
