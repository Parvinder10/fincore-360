import { describe, it, expect } from 'vitest';
import {
  FinancialCalculationEngine,
  roundCurrency,
  addMonthsClamped,
} from './financialEngine.js';

describe('FinancialCalculationEngine Unit Tests', () => {
  it('should accurately calculate standard reducing balance EMI', () => {
    // $10,000 at 12% for 12 months:
    // r = 0.01, (1.01)^12 = 1.12682503
    // EMI = 10000 * 0.01 * 1.12682503 / 0.12682503 = 888.48788 -> 888.49
    const emi = FinancialCalculationEngine.calculateEMI(10000, 12.0, 12);
    expect(emi).toBe(888.49);
  });

  it('should handle zero-interest loans accurately', () => {
    const emi = FinancialCalculationEngine.calculateEMI(6000, 0, 12);
    expect(emi).toBe(500.0);
  });

  it('should throw error for non-positive principal or terms', () => {
    expect(() => FinancialCalculationEngine.calculateEMI(0, 10, 12)).toThrow();
    expect(() => FinancialCalculationEngine.calculateEMI(-500, 10, 12)).toThrow();
    expect(() => FinancialCalculationEngine.calculateEMI(1000, 10, 0)).toThrow();
  });

  it('should clamp month-end dates correctly in leap years', () => {
    const jan31_2024 = new Date(Date.UTC(2024, 0, 31));
    const nextMonth = addMonthsClamped(jan31_2024, 1);
    // Leap year February: 29 days
    expect(nextMonth.getUTCDate()).toBe(29);
    expect(nextMonth.getUTCMonth()).toBe(1); // February (0-indexed)
  });

  it('should correctly allocate waterfall payments', () => {
    const alloc = FinancialCalculationEngine.allocateRepayment(250, 2000, 50, 25);
    expect(alloc.feePortion).toBe(25);
    expect(alloc.interestPortion).toBe(50);
    expect(alloc.principalPortion).toBe(175);
    expect(alloc.newOutstandingPrincipal).toBe(1825);
  });
});
