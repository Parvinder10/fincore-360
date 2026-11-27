/**
 * FINCORE 360 - Financial Calculation Engine
 * 
 * Provides production-grade financial math for loan origination,
 * amortization schedules, repayment allocation, late penalties,
 * and ledger balance tracking.
 */

export interface LoanParameters {
  principalAmount: number;
  annualInterestRate: number; // e.g. 10.5 for 10.5%
  termMonths: number;
  disbursementDate?: Date | string;
  firstPaymentDate?: Date | string;
  calculationMethod?: 'REDUCING_BALANCE' | 'FLAT_RATE';
}

export interface AmortizationInstallment {
  installmentNumber: number;
  dueDate: string; // ISO date string YYYY-MM-DD
  beginningBalance: number;
  emi: number;
  principalAmount: number;
  interestAmount: number;
  endingBalance: number;
}

export interface AmortizationScheduleResult {
  monthlyEMI: number;
  totalInterest: number;
  totalPayable: number;
  schedule: AmortizationInstallment[];
}

export interface RepaymentAllocation {
  feePortion: number;
  interestPortion: number;
  principalPortion: number;
  totalApplied: number;
  overpayment: number;
  newOutstandingPrincipal: number;
  newOutstandingInterest: number;
}

/**
 * High-precision rounding to 2 decimal places using half-up arithmetic.
 * Avoids IEEE 754 floating-point drift (e.g. 0.1 + 0.2 !== 0.3).
 */
export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Advance date by N months with proper month-end clamping and leap-year support.
 * For example, 2024-01-31 + 1 month -> 2024-02-29 (leap year 2024),
 * 2025-01-31 + 1 month -> 2025-02-28 (common year 2025).
 */
export function addMonthsClamped(baseDate: Date, monthsToAdd: number): Date {
  const result = new Date(baseDate.getTime());
  const targetDay = result.getDate();
  
  result.setDate(1);
  result.setMonth(result.getMonth() + monthsToAdd);
  
  // Find last day of target month
  const daysInTargetMonth = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(targetDay, daysInTargetMonth));
  
  return result;
}

export class FinancialCalculationEngine {
  /**
   * Calculate Equated Monthly Installment (EMI)
   * Formula: E = P * r * (1 + r)^n / ((1 + r)^n - 1)
   * where r = annualInterestRate / (12 * 100)
   */
  public static calculateEMI(
    principal: number,
    annualRate: number,
    termMonths: number,
    defectFlag?: string
  ): number {
    if (principal <= 0) {
      throw new Error('Principal amount must be strictly greater than zero.');
    }
    if (termMonths <= 0 || !Number.isInteger(termMonths)) {
      throw new Error('Loan term must be a positive integer.');
    }
    if (annualRate < 0) {
      throw new Error('Annual interest rate cannot be negative.');
    }

    // Zero-interest loan edge case
    if (annualRate === 0) {
      return roundCurrency(principal / termMonths);
    }

    // Controlled Defect 1: Incorrect EMI calculation (e.g. flat division or missing compounding)
    if (defectFlag === 'DEFECT_INCORRECT_EMI') {
      // Intentionally faulty logic for defect demonstration
      return roundCurrency((principal + (principal * annualRate) / 100) / termMonths);
    }

    // Standard reducing balance EMI formula
    const monthlyRate = annualRate / (12 * 100);
    const compoundingFactor = Math.pow(1 + monthlyRate, termMonths);
    const emi = (principal * monthlyRate * compoundingFactor) / (compoundingFactor - 1);

    // Controlled Defect 2: Truncation instead of proper rounding
    if (defectFlag === 'DEFECT_INCORRECT_ROUNDING') {
      return Math.floor(emi * 100) / 100; // truncated cents!
    }

    return roundCurrency(emi);
  }

  /**
   * Generate complete amortization schedule with terminal installment reconciliation
   */
  public static generateSchedule(
    params: LoanParameters,
    defectFlag?: string
  ): AmortizationScheduleResult {
    const {
      principalAmount,
      annualInterestRate,
      termMonths,
      disbursementDate = new Date(),
      firstPaymentDate,
      calculationMethod = 'REDUCING_BALANCE',
    } = params;

    if (principalAmount <= 0) throw new Error('Principal must be positive');
    if (termMonths <= 0) throw new Error('Term months must be positive');

    const startDate = firstPaymentDate
      ? new Date(firstPaymentDate)
      : addMonthsClamped(new Date(disbursementDate), 1);

    const schedule: AmortizationInstallment[] = [];

    if (calculationMethod === 'FLAT_RATE') {
      // Flat rate: Interest = P * (R/100) * (T/12)
      const totalInterest = roundCurrency((principalAmount * (annualInterestRate / 100) * termMonths) / 12);
      const totalPayable = roundCurrency(principalAmount + totalInterest);
      const monthlyEMI = roundCurrency(totalPayable / termMonths);
      const monthlyPrincipal = roundCurrency(principalAmount / termMonths);
      const monthlyInterest = roundCurrency(totalInterest / termMonths);

      let balance = principalAmount;
      for (let i = 1; i <= termMonths; i++) {
        const dueDate = addMonthsClamped(startDate, i - 1);
        const isLast = i === termMonths;
        const pComp = isLast ? balance : monthlyPrincipal;
        const endingBal = isLast ? 0 : roundCurrency(balance - pComp);

        schedule.push({
          installmentNumber: i,
          dueDate: dueDate.toISOString().split('T')[0],
          beginningBalance: balance,
          emi: monthlyEMI,
          principalAmount: pComp,
          interestAmount: monthlyInterest,
          endingBalance: endingBal,
        });
        balance = endingBal;
      }

      return {
        monthlyEMI,
        totalInterest,
        totalPayable,
        schedule,
      };
    }

    // Default: REDUCING_BALANCE (standard banking practice)
    const emi = this.calculateEMI(principalAmount, annualInterestRate, termMonths, defectFlag);
    const monthlyRate = annualInterestRate / (12 * 100);

    let currentBalance = roundCurrency(principalAmount);
    let cumulativeInterest = 0;
    let cumulativePrincipal = 0;

    for (let i = 1; i <= termMonths; i++) {
      const dueDate = addMonthsClamped(startDate, i - 1);
      const beginningBalance = currentBalance;

      // Monthly interest based on current outstanding balance
      let interest = annualInterestRate === 0 ? 0 : roundCurrency(beginningBalance * monthlyRate);
      let principal: number;

      if (i === termMonths) {
        // Final installment adjustment to eliminate rounding penny drift
        principal = beginningBalance;
        // Adjust final EMI to match principal + interest exactly
        const finalEmi = roundCurrency(principal + interest);
        const endingBalance = 0;

        cumulativeInterest = roundCurrency(cumulativeInterest + interest);
        cumulativePrincipal = roundCurrency(cumulativePrincipal + principal);

        schedule.push({
          installmentNumber: i,
          dueDate: dueDate.toISOString().split('T')[0],
          beginningBalance,
          emi: finalEmi,
          principalAmount: principal,
          interestAmount: interest,
          endingBalance,
        });
        currentBalance = 0;
      } else {
        principal = roundCurrency(emi - interest);
        // Protection against edge cases where principal exceeds balance
        if (principal > beginningBalance) {
          principal = beginningBalance;
        }
        const endingBalance = roundCurrency(beginningBalance - principal);

        cumulativeInterest = roundCurrency(cumulativeInterest + interest);
        cumulativePrincipal = roundCurrency(cumulativePrincipal + principal);

        schedule.push({
          installmentNumber: i,
          dueDate: dueDate.toISOString().split('T')[0],
          beginningBalance,
          emi,
          principalAmount: principal,
          interestAmount: interest,
          endingBalance,
        });
        currentBalance = endingBalance;
      }
    }

    const totalPayable = roundCurrency(cumulativePrincipal + cumulativeInterest);

    return {
      monthlyEMI: emi,
      totalInterest: cumulativeInterest,
      totalPayable,
      schedule,
    };
  }

  /**
   * Allocate repayment amount according to banking waterfall:
   * 1. Late fee / penalties
   * 2. Accrued interest
   * 3. Principal reduction
   */
  public static allocateRepayment(
    paymentAmount: number,
    outstandingPrincipal: number,
    outstandingInterest: number,
    accruedLateFee: number = 0,
    defectFlag?: string
  ): RepaymentAllocation {
    if (paymentAmount <= 0) {
      throw new Error('Payment amount must be greater than zero.');
    }

    // Controlled Defect 4: Outstanding balance not updated correctly
    if (defectFlag === 'DEFECT_BALANCE_NOT_UPDATED') {
      return {
        feePortion: 0,
        interestPortion: 0,
        principalPortion: 0,
        totalApplied: paymentAmount,
        overpayment: 0,
        newOutstandingPrincipal: outstandingPrincipal, // UNCHANGED!
        newOutstandingInterest: outstandingInterest,
      };
    }

    let remainingPayment = roundCurrency(paymentAmount);

    // 1. Fee portion
    const feePortion = Math.min(remainingPayment, accruedLateFee);
    remainingPayment = roundCurrency(remainingPayment - feePortion);

    // 2. Interest portion
    const interestPortion = Math.min(remainingPayment, outstandingInterest);
    remainingPayment = roundCurrency(remainingPayment - interestPortion);

    // 3. Principal portion
    const principalPortion = Math.min(remainingPayment, outstandingPrincipal);
    remainingPayment = roundCurrency(remainingPayment - principalPortion);

    const overpayment = remainingPayment;
    const newOutstandingPrincipal = roundCurrency(outstandingPrincipal - principalPortion);
    const newOutstandingInterest = roundCurrency(outstandingInterest - interestPortion);
    const totalApplied = roundCurrency(feePortion + interestPortion + principalPortion);

    return {
      feePortion,
      interestPortion,
      principalPortion,
      totalApplied,
      overpayment,
      newOutstandingPrincipal,
      newOutstandingInterest,
    };
  }

  /**
   * Calculate late payment penalty based on days past due date
   */
  public static calculateLatePenalty(
    dueDate: Date | string,
    currentDate: Date | string = new Date(),
    installmentEmi: number,
    gracePeriodDays: number = 5,
    fixedPenalty: number = 25.0,
    percentagePenaltyRate: number = 0.02 // 2%
  ): { isOverdue: boolean; daysPastDue: number; penaltyAmount: number } {
    const due = new Date(dueDate);
    const curr = new Date(currentDate);

    const diffMs = curr.getTime() - due.getTime();
    const daysPastDue = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (daysPastDue <= gracePeriodDays) {
      return { isOverdue: false, daysPastDue: Math.max(0, daysPastDue), penaltyAmount: 0 };
    }

    // Penalty is max of fixed fee or percentage of EMI
    const percentageFee = roundCurrency(installmentEmi * percentagePenaltyRate);
    const penaltyAmount = roundCurrency(Math.max(fixedPenalty, percentageFee));

    return {
      isOverdue: true,
      daysPastDue,
      penaltyAmount,
    };
  }
}
