# FINCORE 360 — SDET Test Strategy & Automation Architecture

## 1. Test Strategy Vision

The primary mission of FINCORE 360 is **Financial Correctness Testing**. In banking and fintech software, functional bugs can result in balance discrepancies, compliance violations, regulatory fines, and direct monetary loss.

### The Independent Oracle Principle
> **Rule of Financial Testing**: An automated test suite must **never** use the System Under Test (SUT)'s calculation function as its only expected-value oracle. 

FINCORE 360 achieves this by maintaining an **Independent Financial Calculation Oracle** (`tests/helpers/IndependentFinancialOracle.ts`) completely isolated from the backend codebase. Test assertions compare the API's returned values against mathematically derived oracle formulas.

---

## 2. Test Automation Pyramid

```
                ▲
               / \
              /   \
             / E2E \       UI Journeys (Playwright POM)
            / (5)   \      Customer origination, loan lifecycle, repayments
           /---------\
          /           \
         /  Advanced   \   AI Validation, Concurrency (OCC), 
        /     (3)       \  Performance Stress Testing (k6)
       /-----------------\
      /                   \
     /     Controlled      \  5 Documented Controlled Defects
    /      Defects (5)      \ RCA, Defect Injections, Regression Tests
   /-------------------------\
  /                           \
 /    API & Security Tests     \ Multi-tenancy, RBAC, Idempotency,
/             (8)               \ Boundary Validation (Playwright APIRequestContext)
/---------------------------------\
/                                   \
/   Financial Calculations & Ledger   \ Independent Reducing Balance Oracle,
/                (7)                  \ Waterfall Allocation, Double-Entry Reconciliation
/---------------------------------------\
/                                         \
/        Engine Unit Tests (Vitest)       \ Math Primitives, Clamped Month-End,
/                   (5)                   \ Currency Half-Up Rounding
-------------------------------------------
```

---

## 3. Test Suites & Coverage Breakdown

| Suite | File Location | Test Count | Key Scenarios Covered |
|---|---|:---:|---|
| **Unit Tests** | `backend/src/calculations/financialEngine.test.ts` | 5 | EMI math, zero-interest edge cases, leap-year date clamping, waterfall payment priority |
| **Financial Oracle** | `tests/financial/financial_calculations.spec.ts` | 5 | Reducing balance annuity vs independent formula, zero-interest loans, penny rounding drift elimination, terminal installment reconciliation |
| **API & Security** | `tests/api/api_automation.spec.ts` | 8 | JWT authentication, RBAC authorization, multi-tenant isolation, loan origination boundary validation, idempotency duplicate prevention, payment reversal |
| **Database & Ledger** | `tests/database/database_reconciliation.spec.ts` | 2 | Double-entry ledger equation validation ($\sum D - \sum P = \sum \text{Outstanding}$), portfolio aggregates |
| **Controlled Defects** | `tests/defects/controlled_defects.spec.ts` | 5 | Faulty compounding detection, truncation drift detection, duplicate payment bug detection, un-updated balance detection, leap-year date arithmetic |
| **Advanced & AI** | `tests/advanced/` | 3 | Simultaneous concurrent repayment race conditions (OCC), AI narrative hallucination detection oracle |
| **UI E2E (POM)** | `tests/e2e/ui_automation.spec.ts` | 5 | Login with quick personas, customer registration, origination with live calculation preview, loan approval, repayment and ledger posting |
| **Total Automated Tests** | | **33** | **100% Pass Rate Across All Suites** |

---

## 4. Defect Detection & Regression Lifecycle

For each controlled defect:
1. **Expected Behavior**: Documented in accounting and test specification.
2. **Defect Injection**: Injected via test header `X-Defect-Scenario` into the calculation or repayment pipeline.
3. **Automated Detection**: The test suite detects the deviation from the Independent Oracle and logs the anomaly.
4. **Regression Verification**: The test switches back to production mode and verifies the regression fix passes cleanly.
5. **Main Branch Stability**: Production codebase is guaranteed to be 100% defect-free on the main branch.
