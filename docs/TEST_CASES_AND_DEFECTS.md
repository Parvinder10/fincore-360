# FINCORE 360 — Test Cases & Controlled Defect Demonstrations

## Part 1: Automated Test Cases Catalog

| Test ID | Module | Title | Target Assertion | Result |
|---|---|---|---|:---:|
| `FCE-001` | Financial | Standard Reducing Balance EMI | API EMI equals Independent Oracle $E = P \cdot r / (1 - (1+r)^{-n})$ | **PASSED** |
| `FCE-002` | Financial | Zero-Interest Loan ($R = 0\%$) | $E = P / n$, Total Interest = $0.00$, Total Payable = $P$ | **PASSED** |
| `FCE-003` | Financial | Terminal Installment Reconciliation | Ending balance on month $n$ equals exactly $\$0.00$ (no penny drift) | **PASSED** |
| `FCE-004` | Financial | Repayment Waterfall Allocation | Allocation priority: 1. Late fee $\rightarrow$ 2. Accrued interest $\rightarrow$ 3. Principal | **PASSED** |
| `FCE-005` | Financial | Late Fee Grace Period Policy | Days $\le 5 \rightarrow \$0.00$; Days $> 5 \rightarrow \max(\$25, 2\%\text{ of EMI})$ | **PASSED** |
| `API-001` | API | Authentication & Token Validation | Invalid password $\rightarrow$ 401; Malformed token $\rightarrow$ 401 | **PASSED** |
| `API-002` | API | Role-Based Access Control (RBAC) | Standard User attempting user management $\rightarrow$ 403 Forbidden | **PASSED** |
| `API-003` | API | Multi-Tenant Data Isolation | Tenant 1 querying Tenant 2 record by ID $\rightarrow$ 404 Not Found | **PASSED** |
| `API-004` | API | Loan Origination Lifecycle | Status = PENDING_APPROVAL, schedule has $n$ installments | **PASSED** |
| `API-005` | API | Loan Validation Error Handling | Negative principal, zero term, missing customer $\rightarrow$ 400 Bad Request | **PASSED** |
| `API-006` | API | Loan Approval State Transition | PENDING_APPROVAL $\rightarrow$ ACTIVE with DISBURSEMENT transaction in ledger | **PASSED** |
| `API-007` | API | Idempotency Duplicate Prevention | Duplicate idempotency key $\rightarrow$ 409 Conflict rejection | **PASSED** |
| `API-008` | API | Repayment Reversal & Ledger Balance | Reversal creates compensating REVERSAL txn, restores principal | **PASSED** |
| `DB-001` | Database | Double-Entry Ledger Equation | $\sum D_{\text{Ledger}} - \sum P_{\text{Ledger}} == \sum \text{Outstanding}_{\text{Loans}}$ | **PASSED** |
| `DB-002` | Database | Portfolio Aggregate Accuracy | Sum of loan statuses equals total loans in master database | **PASSED** |
| `ADV-001` | Advanced | Concurrent Repayment Race Guard | Optimistic locking detects conflict; prevents balance corruption | **PASSED** |
| `AI-001` | AI | Authoritative Summary Validation | Authoritative AI narrative passes Oracle with 0 anomalies | **PASSED** |
| `AI-002` | AI | Hallucination Detection Oracle | Injected hallucinated figures are caught with exact variance amounts | **PASSED** |
| `UI-001` | UI E2E | Admin Login & Dashboard Metrics | Quick login persona loads KPI cards and recent loan table | **PASSED** |
| `UI-002` | UI E2E | Customer Registration Workflow | Modal registration adds customer to searchable directory | **PASSED** |
| `UI-003` | UI E2E | Loan Origination with Live Preview | Interactive terms form displays real-time calculation preview | **PASSED** |
| `UI-004` | UI E2E | Loan Detail, Amortization & Repayment | Displays 12-month schedule table and posts repayment to ledger | **PASSED** |
| `UI-005` | UI E2E | Reports Page Reconciliation Audit | Double-entry ledger reconciliation banner displays BALANCED | **PASSED** |

---

## Part 2: Five Controlled Defect Demonstrations (SDET Portfolio Focus)

### Defect 1: Incorrect Compounding in Monthly EMI Calculation
- **Scenario ID**: `DEFECT-001`
- **Expected Behavior**: Monthly EMI on a reducing balance loan must compound monthly according to annuity principles:
  $$E = P \cdot \frac{r(1+r)^n}{(1+r)^n - 1}$$
- **Defect Introduced**: The compounding factor is omitted, reverting erroneously to flat simple division $(P + (P \cdot R)/100)/n$.
- **Automated Detection Test**: `tests/defects/controlled_defects.spec.ts` (`DEFECT-001`).
- **Failing Output Captured**:
  ```text
  [DEFECT-001 Caught] Expected EMI: $941.47, Faulty EMI: $933.33
  AssertionError: expect(received).not.toBe(expected)
  ```
- **Root Cause & Fix**: Restored standard reducing balance annuity formula with compound interest exponentiation.
- **Regression Result**: **PASSED** ($cleanBody.monthlyEMI == expectedEmi).

---

### Defect 2: Cents Truncation Rounding Drift Bug
- **Scenario ID**: `DEFECT-002`
- **Expected Behavior**: Financial currencies must round using half-up arithmetic (`roundToTwoDecimals`).
- **Defect Introduced**: Developer uses `Math.floor(val * 100) / 100` (truncation), dropping sub-cent fractions. Over an amortization schedule of 24–60 months, this creates cumulative penny under-collection.
- **Automated Detection Test**: `tests/defects/controlled_defects.spec.ts` (`DEFECT-002`).
- **Failing Output Captured**:
  ```text
  AssertionError: Truncated monthly EMI produces underpayment drift ($703.11 vs $703.12).
  ```
- **Root Cause & Fix**: Applied `Math.round((value + Number.EPSILON) * 100) / 100`.
- **Regression Result**: **PASSED**.

---

### Defect 3: Duplicate Repayment Processing (Idempotency Key Bypass)
- **Scenario ID**: `DEFECT-003`
- **Expected Behavior**: When a network timeout or user double-click sends duplicate repayment requests with the same idempotency key, the server must reject the second request with `409 Conflict`.
- **Defect Introduced**: Idempotency lookup is bypassed; duplicate transactions debit customer multiple times.
- **Automated Detection Test**: `tests/defects/controlled_defects.spec.ts` (`DEFECT-003`).
- **Failing Output Captured**:
  ```text
  [DEFECT-003 Caught] Defective engine allowed duplicate payment with status 200!
  ```
- **Root Cause & Fix**: Added atomic database pre-check on `idempotencyKey` with unique constraint in Prisma.
- **Regression Result**: **PASSED** (Second request rejected with `409 Conflict: DUPLICATE_IDEMPOTENCY_KEY`).

---

### Defect 4: Un-Updated Outstanding Principal Balance
- **Scenario ID**: `DEFECT-004`
- **Expected Behavior**: When a repayment is made, the principal portion must reduce `outstandingPrincipal` by the exact principal portion.
- **Defect Introduced**: Payment transaction is recorded in ledger, but `outstandingPrincipal` on the loan master record is left unchanged.
- **Automated Detection Test**: `tests/defects/controlled_defects.spec.ts` (`DEFECT-004`).
- **Failing Output Captured**:
  ```text
  [DEFECT-004 Caught] Repayment was processed but principal balance was not decremented!
  Expected: < 10000, Received: 10000
  ```
- **Root Cause & Fix**: Updated database transaction to execute atomic dual-write: update `Loan.outstandingPrincipal` within the exact same database transaction block as `Transaction.create`.
- **Regression Result**: **PASSED** (Balance decrements accurately).

---

### Defect 5: Leap-Year and Month-End Date Clamp Shift Bug
- **Scenario ID**: `DEFECT-005`
- **Expected Behavior**: A loan originated on January 31 must have its second installment due on February 28 (or February 29 during leap years), not March 2 or March 3.
- **Defect Introduced**: Standard JavaScript `date.setMonth(date.getMonth() + 1)` rolls January 31 into March 2 or 3!
- **Automated Detection Test**: `tests/defects/controlled_defects.spec.ts` (`DEFECT-005`).
- **Failing Output Captured**:
  ```text
  Expected: "2024-02-29", Received: "2024-03-02"
  ```
- **Root Cause & Fix**: Implemented `addMonthsClamped(date, months)` which queries the number of days in the target month and clamps the day (`Math.min(day, daysInTargetMonth)`).
- **Regression Result**: **PASSED** (2024 leap year produces Feb 29; 2025 produces Feb 28).
