export class TestDataFactory {
  public static createCustomerPayload(overrides: Partial<any> = {}) {
    const randomSuffix = Math.floor(Math.random() * 90000) + 10000;
    return {
      firstName: `FinTester${randomSuffix}`,
      lastName: `Customer${randomSuffix}`,
      email: `fin.test.${randomSuffix}@example.com`,
      phone: `+1-555-${randomSuffix}`,
      creditScore: 735,
      employmentStatus: 'EMPLOYED',
      annualIncome: 95000,
      kycStatus: 'VERIFIED',
      ...overrides,
    };
  }

  public static createLoanPayload(customerId: string, overrides: Partial<any> = {}) {
    return {
      customerId,
      principalAmount: 20000,
      annualInterestRate: 9.75,
      termMonths: 24,
      calculationMethod: 'REDUCING_BALANCE',
      ...overrides,
    };
  }

  public static createRepaymentPayload(loanId: string, overrides: Partial<any> = {}) {
    const uniqueKey = `IDEMP-${Date.now()}-${Math.floor(Math.random() * 100000)}`;
    return {
      loanId,
      amount: 920.65,
      paymentMethod: 'ACH',
      idempotencyKey: uniqueKey,
      referenceNote: 'Automated test installment repayment',
      ...overrides,
    };
  }
}
