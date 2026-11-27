import { test, expect } from '../helpers/fixtures.js';

test.describe('Financial Calculation Engine — Independent Oracle Verification', () => {
  test.beforeEach(async ({ apiClient }) => {
    await apiClient.login('admin@fincore360.com', 'Admin@123456');
  });

  test('FCE-001: Standard Reducing Balance EMI matches independent oracle exactly', async ({
    apiClient,
    oracle,
  }) => {
    const loanPayload = {
      principalAmount: 10000,
      annualInterestRate: 9.5,
      termMonths: 12,
      calculationMethod: 'REDUCING_BALANCE',
    };

    const expectedEmi = oracle.calculateExpectedEMI(
      loanPayload.principalAmount,
      loanPayload.annualInterestRate,
      loanPayload.termMonths
    );

    const { response, body } = await apiClient.calculateLoan(loanPayload);
    expect(response.status()).toBe(200);

    // Assert application calculation equals independent mathematical oracle
    expect(body.monthlyEMI).toBe(expectedEmi);
    expect(body.totalPayable).toBeGreaterThan(loanPayload.principalAmount);
    expect(body.totalInterest).toBe(oracle.round(body.totalPayable - loanPayload.principalAmount));
  });

  test('FCE-002: Zero-Interest Loan edge case calculation (R = 0%)', async ({
    apiClient,
    oracle,
  }) => {
    const loanPayload = {
      principalAmount: 2400,
      annualInterestRate: 0.0,
      termMonths: 12,
      calculationMethod: 'REDUCING_BALANCE',
    };

    const expectedEmi = oracle.calculateExpectedEMI(
      loanPayload.principalAmount,
      loanPayload.annualInterestRate,
      loanPayload.termMonths
    );

    const { response, body } = await apiClient.calculateLoan(loanPayload);
    expect(response.status()).toBe(200);

    // E = 2400 / 12 = 200.00
    expect(body.monthlyEMI).toBe(200.0);
    expect(body.monthlyEMI).toBe(expectedEmi);
    expect(body.totalInterest).toBe(0.0);
    expect(body.totalPayable).toBe(2400.0);
  });

  test('FCE-003: Terminal installment reconciliation eliminates penny drift (Ending Balance = $0.00)', async ({
    apiClient,
    oracle,
  }) => {
    // Uneven loan amount prone to floating point decimal drift: $13,750 at 8.75% for 19 months
    const loanPayload = {
      principalAmount: 13750,
      annualInterestRate: 8.75,
      termMonths: 19,
      calculationMethod: 'REDUCING_BALANCE',
    };

    const expectedSchedule = oracle.generateExpectedSchedule({
      principal: loanPayload.principalAmount,
      annualRatePercentage: loanPayload.annualInterestRate,
      termMonths: loanPayload.termMonths,
    });

    const { response, body } = await apiClient.calculateLoan(loanPayload);
    expect(response.status()).toBe(200);

    const schedule = body.schedulePreview;
    expect(schedule).toHaveLength(loanPayload.termMonths);

    // Check final installment
    const lastInstallment = schedule[schedule.length - 1];
    expect(lastInstallment.endingBalance).toBe(0.0);

    // Verify sum of principal components across all installments equals loan principal
    const totalPrincipalScheduled = schedule.reduce((sum: number, item: any) => sum + item.principalAmount, 0);
    expect(oracle.round(totalPrincipalScheduled)).toBe(loanPayload.principalAmount);
  });

  test('FCE-004: Repayment waterfall allocation priorities (Fees -> Interest -> Principal)', async ({
    oracle,
  }) => {
    const currentPrincipal = 5000.0;
    const currentInterest = 150.0;
    const currentLateFees = 25.0;

    // Partial payment of $100: covers $25 fee, $75 interest, $0 principal
    const partialAllocation = oracle.calculateExpectedAllocation(
      100.0,
      currentPrincipal,
      currentInterest,
      currentLateFees
    );

    expect(partialAllocation.feePaid).toBe(25.0);
    expect(partialAllocation.interestPaid).toBe(75.0);
    expect(partialAllocation.principalPaid).toBe(0.0);
    expect(partialAllocation.expectedNewPrincipal).toBe(5000.0);
    expect(partialAllocation.expectedNewInterest).toBe(75.0);

    // Larger payment of $600: covers $25 fee, $150 interest, $425 principal
    const fullMonthlyAllocation = oracle.calculateExpectedAllocation(
      600.0,
      currentPrincipal,
      currentInterest,
      currentLateFees
    );

    expect(fullMonthlyAllocation.feePaid).toBe(25.0);
    expect(fullMonthlyAllocation.interestPaid).toBe(150.0);
    expect(fullMonthlyAllocation.principalPaid).toBe(425.0);
    expect(fullMonthlyAllocation.expectedNewPrincipal).toBe(4575.0);
    expect(fullMonthlyAllocation.expectedNewInterest).toBe(0.0);
  });

  test('FCE-005: Late fee assessment policy within and past grace period', async ({ oracle }) => {
    const emi = 850.0;
    const baseDueDate = new Date('2026-03-01T00:00:00Z');

    // Scenario A: 3 days past due date (Within 5-day grace period)
    const withinGraceDate = new Date('2026-03-04T00:00:00Z');
    const withinGrace = oracle.calculateExpectedLatePenalty(baseDueDate, withinGraceDate, emi);
    expect(withinGrace.isOverdue).toBe(false);
    expect(withinGrace.expectedPenalty).toBe(0);

    // Scenario B: 15 days past due date (Exceeds grace period)
    // 2% of $850 = $17.00; Policy: Max($25 fixed, $17 percentage) = $25.00
    const pastGraceDate = new Date('2026-03-16T00:00:00Z');
    const pastGrace = oracle.calculateExpectedLatePenalty(baseDueDate, pastGraceDate, emi);
    expect(pastGrace.isOverdue).toBe(true);
    expect(pastGrace.expectedPenalty).toBe(25.0);
  });
});
