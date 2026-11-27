# FINCORE 360 — Interview Preparation & Demonstration Playbook

> **Candidate**: Parvinder  
> **Role Target**: Senior SDET / QA Automation Architect / Fintech Quality Engineer  
> **Core Differentiator**: Financial Correctness Testing, Independent Calculation Oracles, Double-Entry Ledger Reconciliation.

---

## 1. 30-Second Elevator Pitch

> *"FINCORE 360 is a full-stack loan management and automated quality assurance platform built to solve the #1 risk in fintech: financial calculation and transaction inconsistency. Most QA frameworks test whether buttons click and APIs return 200 OK. FINCORE 360 goes a level deeper: it implements an **independent mathematical test oracle** that checks every penny of reducing balance EMI compounding, enforces a 3-tier banking repayment waterfall, validates double-entry ledger balance equations, and tests AI-generated financial summaries for hallucinations. It includes 33 automated tests across Vitest and Playwright with 100% pass rates, plus 5 controlled defect demonstrations proving how regression tests catch financial bugs before production."*

---

## 2. Top 5 Technical Interview Questions & Answers

### Q1: "Why did you build an Independent Calculation Oracle instead of using the backend's own calculation functions in tests?"
**Answer**:
> *"If your automated test imports the backend's calculation function to generate the expected result, the test becomes circular. If a developer introduces a compounding formula bug or a rounding error in that function, both the API and the test will produce the exact same wrong answer, and the test will falsely pass! In FINCORE 360, `IndependentFinancialOracle.ts` was written completely independently from the backend without importing application code. It uses distinct logarithmic and mathematical annuity formulas. That way, any discrepancy between the application and authoritative financial math is flagged immediately."*

### Q2: "How do you test financial ledger consistency and double-entry bookkeeping?"
**Answer**:
> *"In FINCORE 360, every loan origination, repayment, and reversal writes an immutable transaction log. We maintain a reconciliation engine that independently verifies the fundamental accounting equation:  
> **Total Disbursed (Ledger) − Total Principal Repaid (Ledger) == Sum of All Loan Outstanding Balances**.  
> If an un-updated balance bug or double-debit occurs, the variance deviates from zero and our automated test `DB-001` fails with `DISCREPANCY_DETECTED`."*

### Q3: "How do you handle race conditions when two users submit repayments simultaneously?"
**Answer**:
> *"We implemented Optimistic Concurrency Control (OCC) using an atomic `version` integer on the Loan entity. In `tests/advanced/concurrent_repayment.spec.ts`, we simulate 3 simultaneous threads firing repayments at the exact same millisecond using `Promise.all`. The database transaction checks that the loan version matches. The first transaction commits and increments the version; conflicting simultaneous requests are locked out or returned with HTTP 409 Conflict rather than allowing silent balance corruption."*

### Q4: "How does your framework test AI-generated financial summaries?"
**Answer**:
> *"In fintech, executive teams increasingly use LLMs to summarize portfolio risk. The danger is hallucination—the LLM inventing numbers. In FINCORE 360, we built an AI Validation Oracle (`tests/advanced/ai_validation.spec.ts`). When an AI summary is generated, our oracle extracts the claimed totals (disbursed, outstanding, interest) and queries the authoritative PostgreSQL database. If any claimed figure deviates by more than 5 cents, the test immediately fails with `FAILED_HALLUCINATION_DETECTED` and cites the exact dollar variance."*

### Q5: "Can you walk me through one of your controlled defect demonstrations?"
**Answer**:
> *"Take Defect #3: Duplicate Repayment Processing. In fintech, if a user double-clicks 'Pay' or a mobile network times out and retries, duplicate payments can drain a customer's bank account. We demonstrate this by passing a test header `X-Defect-Scenario: DEFECT_DUPLICATE_PAYMENT`. When active, the idempotency check is bypassed, and our automated test catches the server returning 200 OK instead of 409 Conflict. When we switch back to normal mode, the regression test passes, proving the fix works. We have 5 such controlled scenarios documented in our catalog."*

---

## 3. Live Demonstration Script (Step-by-Step for Interview)

1. **Start the Platform**:
   ```bash
   npm run start:backend    # http://localhost:4000
   npm run start:frontend   # http://localhost:3000
   ```
2. **Open the Web Browser** at `http://localhost:3000`:
   - Click the **👑 Admin** quick persona button $\rightarrow$ click **Sign In**.
   - Show the **Dashboard**: KPI cards ($36,200 disbursed, outstanding balances, default rate).
3. **Originate a Loan**:
   - Go to **Loan Portfolio** $\rightarrow$ click **+ Originate Loan**.
   - Enter Principal: `$15,000`, Rate: `10.5%`, Term: `12 Months`.
   - Highlight the **Live Calculation Engine Preview** calculating EMI `$1,322.42` in real-time.
   - Click **Originate Facility**.
4. **Inspect Loan Details & Amortization**:
   - Click **View Facility** $\rightarrow$ show the 12-month amortization schedule.
   - Point out that **Ending Balance in Month 12 is exactly $0.00** (terminal reconciliation).
5. **Demonstrate Ledger Reconciliation**:
   - Navigate to **Reports & Reconciliation**.
   - Show the green **BALANCED** Double-Entry Ledger Reconciliation audit banner.
6. **Trigger a Controlled Defect in Real Time**:
   - In the top bar dropdown **QA Defect Injection Mode**, select **Defect 1: Incorrect Compounding in EMI**.
   - Go to **Originate Loan** and enter `$20,000` at `12%` for `24 months`.
   - Show that the faulty calculation outputs `$933.33` instead of the correct `$941.47`!
   - Reset back to **Normal (Bug-Free Engine)**.
7. **Run the Automated Tests**:
   ```bash
   npm run test:all
   ```
   - Show 28 Playwright tests passing in under 16 seconds!
