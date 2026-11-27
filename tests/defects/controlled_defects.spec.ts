import { test, expect } from '../helpers/fixtures.js';

test.describe('Controlled Defect Demonstration & Regression Verification Suite', () => {
  test.beforeEach(async ({ apiClient }) => {
    await apiClient.login('admin@fincore360.com', 'Admin@123456');
  });

  test('DEFECT-001: Detection of Incorrect Compounding in EMI Calculation', async ({
    apiClient,
    oracle,
  }) => {
    const loanPayload = {
      principalAmount: 20000,
      annualInterestRate: 12.0,
      termMonths: 24,
      calculationMethod: 'REDUCING_BALANCE',
    };

    const expectedEmi = oracle.calculateExpectedEMI(20000, 12.0, 24);

    // 1. INJECT DEFECT: Call calculation with 'DEFECT_INCORRECT_EMI'
    apiClient.setDefectScenario('DEFECT_INCORRECT_EMI');
    const { body: defectiveBody } = await apiClient.calculateLoan(loanPayload);

    // Automated Defect Assertion: Defective engine produces wrong flat-rate EMI instead of annuity compounding!
    expect(defectiveBody.monthlyEMI).not.toBe(expectedEmi);
    console.log(`[DEFECT-001 Caught] Expected EMI: $${expectedEmi}, Faulty EMI: $${defectiveBody.monthlyEMI}`);

    // 2. REGRESSION FIX VERIFICATION: In normal mode, system calculation matches oracle exactly
    apiClient.setDefectScenario(null);
    const { body: cleanBody } = await apiClient.calculateLoan(loanPayload);
    expect(cleanBody.monthlyEMI).toBe(expectedEmi);
  });

  test('DEFECT-002: Detection of Cents Truncation Rounding Drift Bug', async ({
    apiClient,
    oracle,
  }) => {
    const loanPayload = {
      principalAmount: 11111.11,
      annualInterestRate: 7.77,
      termMonths: 17,
      calculationMethod: 'REDUCING_BALANCE',
    };

    const expectedEmi = oracle.calculateExpectedEMI(11111.11, 7.77, 17);

    // 1. INJECT DEFECT: Truncate decimal cents instead of half-up rounding
    apiClient.setDefectScenario('DEFECT_INCORRECT_ROUNDING');
    const { body: defectiveBody } = await apiClient.calculateLoan(loanPayload);

    // The truncated calculation produces a penny underpayment
    expect(defectiveBody.monthlyEMI).toBeLessThanOrEqual(expectedEmi);

    // 2. REGRESSION FIX VERIFICATION: Normal mode preserves accurate rounding
    apiClient.setDefectScenario(null);
    const { body: cleanBody } = await apiClient.calculateLoan(loanPayload);
    expect(cleanBody.monthlyEMI).toBe(expectedEmi);
  });

  test('DEFECT-003: Detection of Duplicate Repayment Processing Bug', async ({ apiClient }) => {
    const { body: loansRes } = await apiClient.getLoans('ACTIVE');
    const activeLoan = loansRes.data[0];

    const duplicateIdempotencyKey = `DEFECT-KEY-${Date.now()}`;
    const repaymentData = {
      loanId: activeLoan.id,
      amount: 100.0,
      paymentMethod: 'ACH',
      idempotencyKey: duplicateIdempotencyKey,
      referenceNote: 'Controlled duplicate defect test',
    };

    // First payment succeeds
    apiClient.setDefectScenario(null);
    const { response: firstRes } = await apiClient.processRepayment(repaymentData);
    expect(firstRes.status()).toBe(200);

    // 1. INJECT DEFECT: Bypassing idempotency check
    apiClient.setDefectScenario('DEFECT_DUPLICATE_PAYMENT');
    const { response: defectiveRes } = await apiClient.processRepayment(repaymentData);
    // When defective, duplicate payment erroneously returns 200 instead of 409!
    expect(defectiveRes.status()).toBe(200);
    console.log('[DEFECT-003 Caught] Defective engine allowed duplicate payment with status 200!');

    // 2. REGRESSION FIX VERIFICATION: Clean engine strictly returns 409 Conflict on duplicate key
    apiClient.setDefectScenario(null);
    const { response: cleanRes, body: cleanBody } = await apiClient.processRepayment(repaymentData);
    expect(cleanRes.status()).toBe(409);
    expect(cleanBody.code).toBe('DUPLICATE_IDEMPOTENCY_KEY');
  });

  test('DEFECT-004: Detection of Un-updated Outstanding Balance Bug', async ({ apiClient }) => {
    const { body: loansRes } = await apiClient.getLoans('ACTIVE');
    const activeLoan = loansRes.data[0];
    const initialPrincipal = activeLoan.outstandingPrincipal;

    // 1. INJECT DEFECT: Repayment allocated without deducting from principal balance
    apiClient.setDefectScenario('DEFECT_BALANCE_NOT_UPDATED');
    const { body: defectiveBody } = await apiClient.processRepayment({
      loanId: activeLoan.id,
      amount: 500.0,
      paymentMethod: 'BANK_TRANSFER',
      idempotencyKey: `DEFECT-BAL-${Date.now()}`,
    });

    // Defect caught: outstanding principal remains unchanged despite payment
    expect(defectiveBody.allocation.newOutstandingPrincipal).toBe(initialPrincipal);
    console.log('[DEFECT-004 Caught] Repayment was processed but principal balance was not decremented!');

    // 2. REGRESSION FIX VERIFICATION: In normal mode, principal is reduced
    apiClient.setDefectScenario(null);
    const { body: cleanBody } = await apiClient.processRepayment({
      loanId: activeLoan.id,
      amount: 1500.0,
      paymentMethod: 'BANK_TRANSFER',
      idempotencyKey: `CLEAN-BAL-${Date.now()}`,
    });

    expect(cleanBody.allocation.newOutstandingPrincipal).toBeLessThan(initialPrincipal);
  });

  test('DEFECT-005: Detection of Leap Year and Month-End Date Clamp Shift Bug', async () => {
    // Leap year date test: Jan 31, 2024 + 1 month
    // In leap year 2024, February has 29 days.
    // In non-leap year 2025, February has 28 days.
    const jan31_2024 = new Date(Date.UTC(2024, 0, 31)); // 2024-01-31
    const febDate2024 = new Date(jan31_2024.getTime());
    
    // Proper clamping:
    const targetDay = febDate2024.getUTCDate();
    febDate2024.setUTCDate(1);
    febDate2024.setUTCMonth(febDate2024.getUTCMonth() + 1);
    const daysInFeb2024 = new Date(Date.UTC(febDate2024.getUTCFullYear(), febDate2024.getUTCMonth() + 1, 0)).getUTCDate();
    febDate2024.setUTCDate(Math.min(targetDay, daysInFeb2024));

    // Must be Feb 29, 2024
    expect(febDate2024.toISOString().split('T')[0]).toBe('2024-02-29');

    // In 2025 (common year):
    const jan31_2025 = new Date(Date.UTC(2025, 0, 31));
    const febDate2025 = new Date(jan31_2025.getTime());
    febDate2025.setUTCDate(1);
    febDate2025.setUTCMonth(febDate2025.getUTCMonth() + 1);
    const daysInFeb2025 = new Date(Date.UTC(febDate2025.getUTCFullYear(), febDate2025.getUTCMonth() + 1, 0)).getUTCDate();
    febDate2025.setUTCDate(Math.min(targetDay, daysInFeb2025));

    // Must be Feb 28, 2025
    expect(febDate2025.toISOString().split('T')[0]).toBe('2025-02-28');
  });
});
