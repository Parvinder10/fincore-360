import { test, expect } from '../helpers/fixtures.js';
import { TestDataFactory } from '../helpers/TestDataFactory.js';

test.describe('API Automation Suite — Security, Transactions & Lifecycle', () => {
  test('API-001: Authentication rejection on invalid credentials and expired token', async ({
    apiClient,
  }) => {
    // 1. Invalid password
    const { response: badPassRes, body: badPassBody } = await apiClient.login(
      'admin@fincore360.com',
      'WrongPassword!999'
    );
    expect(badPassRes.status()).toBe(401);
    expect(badPassBody.code).toBe('INVALID_CREDENTIALS');

    // 2. Malformed token access
    apiClient.setToken('malformed_jwt_bearer_token_xyz');
    const { response: unauthRes } = await apiClient.getCustomers();
    expect(unauthRes.status()).toBe(401);
  });

  test('API-002: Role-Based Access Control (RBAC) restricts non-admin from user management', async ({
    apiClient,
  }) => {
    // Login as STANDARD_USER
    const { response } = await apiClient.login('user@fincore360.com', 'Password@123456');
    expect(response.status()).toBe(200);

    // Standard user attempting to create an internal user account
    const { response: forbiddenRes, body } = await apiClient.requestInternal(
      'POST',
      'http://localhost:4000/api/users',
      {
        email: 'attacker@fincore360.com',
        password: 'Password@123456',
        name: 'Attacker User',
        role: 'ADMIN',
      }
    );

    expect(forbiddenRes.status()).toBe(403);
    expect(body.code).toBe('INSUFFICIENT_PERMISSIONS');
  });

  test('API-003: Multi-Tenant Data Isolation (Tenant 1 cannot read Tenant 2 records)', async ({
    apiClient,
  }) => {
    // 1. Login as Tenant 2 Admin
    await apiClient.login('tenant2@betalending.com', 'Password@123456');
    const { body: tenant2Custs } = await apiClient.getCustomers();
    expect(tenant2Custs.data.length).toBeGreaterThan(0);
    const tenant2CustomerId = tenant2Custs.data[0].id;

    // 2. Switch back to Tenant 1 Admin
    await apiClient.login('admin@fincore360.com', 'Admin@123456');

    // Tenant 1 attempting to fetch Tenant 2 customer by ID
    const { response: crossTenantRes } = await apiClient.getCustomer(tenant2CustomerId);
    expect(crossTenantRes.status()).toBe(404);
  });

  test('API-004: Loan Origination and Amortization Creation (Positive Scenario)', async ({
    apiClient,
  }) => {
    await apiClient.login('admin@fincore360.com', 'Admin@123456');

    const { body: custRes } = await apiClient.getCustomers();
    const customer = custRes.data[0];

    const loanData = TestDataFactory.createLoanPayload(customer.id, {
      principalAmount: 18000,
      annualInterestRate: 10.5,
      termMonths: 12,
    });

    const { response, body } = await apiClient.createLoan(loanData);
    expect(response.status()).toBe(201);
    expect(body.loan.status).toBe('PENDING_APPROVAL');
    expect(body.loan.principalAmount).toBe(18000);
    expect(body.loan.repaymentSchedules).toHaveLength(12);

    // Verify amortization first and last installments
    const schedules = body.loan.repaymentSchedules;
    expect(schedules[0].installmentNumber).toBe(1);
    expect(schedules[11].installmentNumber).toBe(12);
    expect(schedules[11].endingBalance).toBe(0.0);
  });

  test('API-005: Loan Origination Validation Errors (Negative Scenarios)', async ({
    apiClient,
  }) => {
    await apiClient.login('admin@fincore360.com', 'Admin@123456');
    const { body: custRes } = await apiClient.getCustomers();
    const customerId = custRes.data[0].id;

    // A: Negative Principal
    const { response: negRes } = await apiClient.createLoan({
      customerId,
      principalAmount: -5000,
      annualInterestRate: 10.0,
      termMonths: 12,
    });
    expect(negRes.status()).toBe(400);

    // B: Zero / Negative Term
    const { response: zeroTermRes } = await apiClient.createLoan({
      customerId,
      principalAmount: 5000,
      annualInterestRate: 10.0,
      termMonths: 0,
    });
    expect(zeroTermRes.status()).toBe(400);

    // C: Missing Customer ID
    const { response: missingCustRes } = await apiClient.createLoan({
      principalAmount: 5000,
      annualInterestRate: 10.0,
      termMonths: 12,
    });
    expect(missingCustRes.status()).toBe(400);
  });

  test('API-006: Loan Approval and Disbursement State Transition', async ({ apiClient }) => {
    await apiClient.login('officer@fincore360.com', 'Officer@123456');

    // Retrieve pending loan
    const { body: loansRes } = await apiClient.getLoans('PENDING_APPROVAL');
    expect(loansRes.data.length).toBeGreaterThan(0);
    const pendingLoan = loansRes.data[0];

    // Approve loan
    const { response: approveRes, body: approveBody } = await apiClient.approveLoan(pendingLoan.id);
    expect(approveRes.status()).toBe(200);
    expect(approveBody.loan.status).toBe('ACTIVE');

    // Attempting to approve an already ACTIVE loan must fail
    const { response: reApproveRes } = await apiClient.approveLoan(pendingLoan.id);
    expect(reApproveRes.status()).toBe(400);
    expect(reApproveRes.statusText()).toBeDefined();
  });

  test('API-007: Idempotent Repayment Processing (Prevents Duplicate Payments)', async ({
    apiClient,
  }) => {
    await apiClient.login('admin@fincore360.com', 'Admin@123456');

    // Find active loan
    const { body: loansRes } = await apiClient.getLoans('ACTIVE');
    const activeLoan = loansRes.data[0];

    const uniqueIdempotencyKey = `IDEMP-TEST-${Date.now()}`;
    const repaymentData = {
      loanId: activeLoan.id,
      amount: 150.0,
      paymentMethod: 'ACH',
      idempotencyKey: uniqueIdempotencyKey,
      referenceNote: 'Idempotency integrity test',
    };

    // First attempt: Must succeed
    const { response: firstRes, body: firstBody } = await apiClient.processRepayment(repaymentData);
    expect(firstRes.status()).toBe(200);
    expect(firstBody.transaction.idempotencyKey).toBe(uniqueIdempotencyKey);

    // Second attempt with SAME idempotency key: Must be rejected with 409 Conflict
    const { response: secondRes, body: secondBody } = await apiClient.processRepayment(repaymentData);
    expect(secondRes.status()).toBe(409);
    expect(secondBody.code).toBe('DUPLICATE_IDEMPOTENCY_KEY');
  });

  test('API-008: Repayment Reversal and Ledger Restoration', async ({ apiClient }) => {
    await apiClient.login('admin@fincore360.com', 'Admin@123456');

    const { body: loansRes } = await apiClient.getLoans('ACTIVE');
    const activeLoan = loansRes.data[0];
    const initialBalance = activeLoan.outstandingPrincipal;

    // Process repayment of $1,800 (exceeds accrued interest so principal is reduced)
    const { body: repayBody } = await apiClient.processRepayment({
      loanId: activeLoan.id,
      amount: 1800.0,
      paymentMethod: 'BANK_TRANSFER',
      idempotencyKey: `IDEMP-REV-${Date.now()}`,
    });

    const txId = repayBody.transaction.id;
    const balanceAfterRepayment = repayBody.loan.outstandingPrincipal;
    expect(balanceAfterRepayment).toBeLessThan(initialBalance);

    // Execute reversal
    const { response: revRes, body: revBody } = await apiClient.reverseRepayment(
      txId,
      'Cardholder disputed charge'
    );
    expect(revRes.status()).toBe(200);
    expect(revBody.reversalTransaction.type).toBe('REVERSAL');
    expect(revBody.reversalTransaction.amount).toBe(-1800.0);

    // Assert loan outstanding balance is restored
    expect(revBody.loan.outstandingPrincipal).toBe(initialBalance);
  });
});
