/**
 * FINCORE 360 - Independent Financial Calculation Oracle
 * 
 * CRITICAL SDET PRINCIPLE:
 * "Never use the application's own calculation function as the only expected-value oracle."
 * 
 * This module is completely independent from the backend codebase.
 * It independently implements banking financial mathematics, amortization formulas,
 * waterfall allocation, and ledger consistency equations for test verification.
 */

export interface ExpectedLoanTerms {
  principal: number;
  annualRatePercentage: number;
  termMonths: number;
}

export interface ExpectedInstallment {
  installmentNumber: number;
  beginningBalance: number;
  emi: number;
  principalComponent: number;
  interestComponent: number;
  endingBalance: number;
}

export interface ExpectedScheduleResult {
  monthlyEMI: number;
  totalInterest: number;
  totalPayable: number;
  installments: ExpectedInstallment[];
}

export class IndependentFinancialOracle {
  /**
   * Currency rounding to 2 decimal places using half-up arithmetic
   */
  public static round(val: number): number {
    return Math.round((val + Number.EPSILON) * 100) / 100;
  }

  /**
   * Independent EMI calculation using standard annuity formula:
   * E = P * r / (1 - (1 + r)^(-n))
   * where r = annualRate / (12 * 100)
   */
  public static calculateExpectedEMI(
    principal: number,
    annualRatePercentage: number,
    termMonths: number
  ): number {
    if (principal <= 0) throw new Error('Principal must be positive');
    if (termMonths <= 0) throw new Error('Term must be positive');

    // Edge case: Zero interest rate
    if (annualRatePercentage === 0) {
      return this.round(principal / termMonths);
    }

    const r = annualRatePercentage / (12 * 100);
    const n = termMonths;
    // Alternative formulation of reducing balance annuity
    const emi = (principal * r) / (1 - Math.pow(1 + r, -n));

    return this.round(emi);
  }

  /**
   * Generate complete expected amortization schedule
   */
  public static generateExpectedSchedule(terms: ExpectedLoanTerms): ExpectedScheduleResult {
    const { principal, annualRatePercentage, termMonths } = terms;
    const emi = this.calculateExpectedEMI(principal, annualRatePercentage, termMonths);
    const monthlyRate = annualRatePercentage / (12 * 100);

    let balance = this.round(principal);
    let totalInterest = 0;
    const installments: ExpectedInstallment[] = [];

    for (let i = 1; i <= termMonths; i++) {
      const beginningBalance = balance;
      const interestComponent = annualRatePercentage === 0 ? 0 : this.round(beginningBalance * monthlyRate);
      
      let principalComponent: number;
      let endingBalance: number;
      let currentEmi = emi;

      if (i === termMonths) {
        // Terminal installment: absorbs penny rounding variance to guarantee 0 balance
        principalComponent = beginningBalance;
        currentEmi = this.round(principalComponent + interestComponent);
        endingBalance = 0;
      } else {
        principalComponent = this.round(emi - interestComponent);
        endingBalance = this.round(beginningBalance - principalComponent);
      }

      totalInterest = this.round(totalInterest + interestComponent);
      balance = endingBalance;

      installments.push({
        installmentNumber: i,
        beginningBalance,
        emi: currentEmi,
        principalComponent,
        interestComponent,
        endingBalance,
      });
    }

    const totalPayable = this.round(principal + totalInterest);

    return {
      monthlyEMI: emi,
      totalInterest,
      totalPayable,
      installments,
    };
  }

  /**
   * Independent repayment allocation waterfall:
   * 1. Late fee / penalties
   * 2. Accrued interest
   * 3. Principal reduction
   */
  public static calculateExpectedAllocation(
    repaymentAmount: number,
    currentPrincipal: number,
    currentInterest: number,
    currentLateFees: number = 0
  ) {
    let unallocated = this.round(repaymentAmount);

    const feePaid = Math.min(unallocated, currentLateFees);
    unallocated = this.round(unallocated - feePaid);

    const interestPaid = Math.min(unallocated, currentInterest);
    unallocated = this.round(unallocated - interestPaid);

    const principalPaid = Math.min(unallocated, currentPrincipal);
    unallocated = this.round(unallocated - principalPaid);

    const expectedNewPrincipal = this.round(currentPrincipal - principalPaid);
    const expectedNewInterest = this.round(currentInterest - interestPaid);

    return {
      feePaid,
      interestPaid,
      principalPaid,
      overpayment: unallocated,
      expectedNewPrincipal,
      expectedNewInterest,
    };
  }

  /**
   * Independent Late Fee Policy Calculation:
   * Max of $25 or 2% of installment EMI when past 5-day grace period
   */
  public static calculateExpectedLatePenalty(
    dueDate: Date,
    evaluationDate: Date,
    installmentEmi: number
  ) {
    const diffTime = evaluationDate.getTime() - dueDate.getTime();
    const daysPastDue = Math.floor(diffTime / (1000 * 3600 * 24));

    if (daysPastDue <= 5) {
      return { isOverdue: false, daysPastDue: Math.max(0, daysPastDue), expectedPenalty: 0 };
    }

    const percentageFee = this.round(installmentEmi * 0.02);
    const expectedPenalty = Math.max(25.0, percentageFee);

    return {
      isOverdue: true,
      daysPastDue,
      expectedPenalty,
    };
  }

  /**
   * Independent Double-Entry Ledger Equation:
   * Total Disbursed - Total Principal Repaid == Sum of Outstanding Principal Balances
   */
  public static verifyLedgerBalance(
    disbursements: number[],
    principalRepayments: number[],
    outstandingBalances: number[]
  ): { isBalanced: boolean; variance: number } {
    const totalDisbursed = this.round(disbursements.reduce((a, b) => a + b, 0));
    const totalRepaid = this.round(principalRepayments.reduce((a, b) => a + b, 0));
    const expectedOutstanding = this.round(totalDisbursed - totalRepaid);

    const actualOutstanding = this.round(outstandingBalances.reduce((a, b) => a + b, 0));
    const variance = this.round(Math.abs(expectedOutstanding - actualOutstanding));

    return {
      isBalanced: variance <= 0.02,
      variance,
    };
  }
}
