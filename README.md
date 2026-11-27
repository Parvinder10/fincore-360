# FINCORE 360 — Financial Application Quality & Automation Platform

[![CI/CD Pipeline](https://github.com/Parvinder10/fincore-360/actions/workflows/ci.yml/badge.svg)](https://github.com/Parvinder10/fincore-360/actions/workflows/ci.yml)
[![Live Demo on Vercel](https://img.shields.io/badge/Vercel-Live%20Dashboard-black?logo=vercel)](https://temporary-quick-slate-xf1aftr-anon-mu-topaz.vercel.app)
[![Tests Passing](https://img.shields.io/badge/Tests-33%2F33%20Passing-brightgreen.svg)](https://github.com/Parvinder10/fincore-360)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-blue.svg)](https://www.typescriptlang.org/)
[![Playwright](https://img.shields.io/badge/Playwright-1.65-orange.svg)](https://playwright.dev/)
[![React](https://img.shields.io/badge/React-18.3-61dafb.svg)](https://react.dev/)
[![Fastify](https://img.shields.io/badge/Fastify-4.28-black.svg)](https://fastify.dev/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-336791.svg)](https://www.postgresql.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

> **Architect & Author**: Parvinder  
> **GitHub Repository**: [https://github.com/Parvinder10/fincore-360](https://github.com/Parvinder10/fincore-360)  
> **Live Vercel Dashboard**: [https://temporary-quick-slate-xf1aftr-anon-mu-topaz.vercel.app](https://temporary-quick-slate-xf1aftr-anon-mu-topaz.vercel.app)  
> **Vercel Project**: [parvinder10s-projects/quick-slate-xf1aftr](https://vercel.com/parvinder10s-projects/quick-slate-xf1aftr)  
> **Portfolio Target**: Senior SDET / QA Automation Engineer / Financial Systems Quality Architect  
> **Core Focus**: Financial Correctness Testing, Independent Calculation Oracles, Double-Entry Ledger Reconciliation, Concurrency Guards, and AI Financial Validation.

---

## 1. Executive Summary

In fintech and banking applications, conventional QA that only tests UI clicks and HTTP 200 status codes is insufficient. A minor rounding truncation bug or compounding formula flaw can cause systemic balance discrepancies, regulatory audits, and monetary losses.

**FINCORE 360** is an enterprise-grade loan management platform paired with an advanced SDET automation framework. It features an **Independent Financial Calculation Oracle** that mathematically validates reducing balance annuity compounding, a 3-tier repayment waterfall, double-entry ledger balance equations, and detects AI hallucinations in generated financial summaries.

---

## 2. Technology Stack & Installed Versions

| Component | Technology | Version | Purpose |
|---|---|:---:|---|
| **Frontend** | React + TypeScript + Vite | `18.3.1` / `5.3.4` | Modern fintech dashboard UI with real-time amortization previews |
| **Backend API** | Node.js + Fastify + TypeScript | `4.28.1` / `20.20.2` | High-throughput financial API gateway with JWT & OpenAPI docs |
| **ORM & Database** | Prisma ORM + PostgreSQL / SQLite | `5.22.0` / `15.0` | Dual-mode relational persistence with double-entry ledger constraints |
| **Test Automation** | Playwright Test | `1.65.1` | Browser E2E, Page Object Models, and APIRequestContext automation |
| **Unit Testing** | Vitest | `2.1.9` | High-speed unit testing for core financial math primitives |
| **CI/CD** | GitHub Actions | `v4` | Automated pipeline with PostgreSQL service containers & HTML reporting |
| **Performance** | k6 Load Testing | `latest` | High-concurrency loan calculation & ledger stress testing script |

---

## 3. Core Modules Implemented

1. **Authentication & RBAC**: JWT Bearer token security, bcrypt password hashing, session expiry, role-based access control (`ADMIN`, `LOAN_OFFICER`, `AUDITOR`, `STANDARD_USER`).
2. **Multi-Tenant Data Isolation**: Complete tenant segregation by `organizationId`. Users cannot query or mutate records outside their organization.
3. **Customer Relationship Management**: Customer directory, credit scores (300–850), annual income tracking, KYC verification statuses.
4. **Loan Origination Engine**: Configurable principal, interest rates, terms, and calculation methods (`REDUCING_BALANCE` vs `FLAT_RATE`).
5. **Real-Time Amortization Schedule**: Interactive schedule generator showing monthly Beginning Balance, EMI, Principal Component, Interest Component, Ending Balance, and payment status.
6. **Repayment Processing**: Waterfall allocation priority: (1) Late fees $\rightarrow$ (2) Accrued interest $\rightarrow$ (3) Principal reduction.
7. **Idempotency & Duplicate Protection**: Atomic idempotency keys prevent duplicate payments from network retries or double clicks (HTTP 409 Conflict).
8. **Payment Reversal Workflow**: Reversing settled transactions posts compensating `REVERSAL` ledger entries and restores loan balances.
9. **Double-Entry Ledger Reconciliation**: Independent engine auditing the accounting identity:
   $$\sum \text{Disbursements} - \sum \text{Principal Repayments} = \sum \text{Outstanding Principal}$$
10. **AI Financial Narrative & Validation Oracle**: Generates executive briefs and compares claimed financial figures against authoritative database ledgers to flag hallucinations.

---

## 4. System Architecture

```mermaid
flowchart LR
    subgraph Frontend["Frontend (React 18 + TS)"]
        UI["Dashboard & Origination UI"]
        POM["Page Object Models"]
    end

    subgraph Backend["Backend API (Fastify v4)"]
        Auth["JWT & RBAC Middleware"]
        LoanService["Loan & Repayment Service"]
        CalcEngine["Financial Engine"]
        AIModule["AI Narrative & Oracle"]
    end

    subgraph Database["Ledger & Persistence Layer"]
        Prisma["Prisma ORM"]
        Postgres[("PostgreSQL / SQLite Database<br/>Organizations • Loans • Ledger Transactions")]
    end

    subgraph QA["SDET Quality Framework"]
        Oracle["Independent Financial Oracle"]
        Playwright["Playwright Test Suites"]
    end

    UI -->|REST / JWT| Auth
    Auth --> LoanService
    LoanService --> CalcEngine
    LoanService --> Prisma
    AIModule --> Prisma
    Prisma --> Postgres

    Playwright -->|UI E2E| UI
    Playwright -->|API Testing| Auth
    Playwright -->|Math Verification| Oracle
    Oracle -.->|Independent Comparison| CalcEngine
```

---

## 5. Automated Test Results (33/33 Tests Passing)

```
Test Run Summary:
========================================================================
✔ Unit Tests (Vitest):                         5 passed (1.17s)
✔ Financial Oracle Tests (Playwright):         5 passed (3.80s)
✔ API & Security Tests (Playwright):           8 passed (3.80s)
✔ Database & Ledger Tests (Playwright):        2 passed (0.90s)
✔ Controlled Defect Tests (Playwright):        5 passed (4.20s)
✔ Advanced & AI Oracle Tests (Playwright):     3 passed (2.10s)
✔ End-to-End UI POM Tests (Playwright):        5 passed (11.7s)
========================================================================
Total Test Count:                             33 Passed (0 Failed, 0 Skipped)
Overall Success Rate:                          100.0%
```

---

## 6. Five Controlled Defect Demonstrations

FINCORE 360 includes 5 documented, controlled defect demonstrations in `tests/defects/controlled_defects.spec.ts`:

1. **Defect 1: Incorrect Compounding in Monthly EMI** (`DEFECT-001`): Detects when compounding annuity factor is omitted; logs discrepancy against Independent Oracle.
2. **Defect 2: Cents Truncation Drift Bug** (`DEFECT-002`): Catches when `Math.floor` truncates sub-cent fractions instead of half-up currency rounding.
3. **Defect 3: Duplicate Payment Processing** (`DEFECT-003`): Catches when idempotency guard is bypassed; verifies 409 Conflict rejection.
4. **Defect 4: Un-Updated Outstanding Principal** (`DEFECT-004`): Catches when a payment is logged but the loan master principal balance remains un-decremented.
5. **Defect 5: Leap-Year & Month-End Date Clamp Bug** (`DEFECT-005`): Validates date calculation across leap years (Jan 31 $\rightarrow$ Feb 29 in 2024 vs Feb 28 in 2025).

---

## 7. Quickstart & Execution Commands

### Live Dashboard Demo
- **Live Vercel Application**: [https://temporary-quick-slate-xf1aftr-anon-mu-topaz.vercel.app](https://temporary-quick-slate-xf1aftr-anon-mu-topaz.vercel.app)
- **Vercel Project Dashboard**: [https://vercel.com/parvinder10s-projects/quick-slate-xf1aftr](https://vercel.com/parvinder10s-projects/quick-slate-xf1aftr)

### Prerequisites
- Node.js v20+ and npm v10+
- Git

### Installation & Setup
```bash
# Clone the repository
git clone https://github.com/Parvinder10/fincore-360.git
cd fincore-360

# Install dependencies
npm install
cd backend && npm install
cd ../frontend && npm install
cd ..

# Initialize Database & Seed Financial Fixtures
npm run seed
```

### Running the Application
```bash
# Terminal 1: Start Backend API (Port 4000)
npm run start:backend

# Terminal 2: Start Frontend Dashboard (Port 3000)
npm run start:frontend
```
*Access the Web Application at: `http://localhost:3000`*  
*Access Swagger API Documentation at: `http://localhost:4000/docs`*

### Executing Automated Test Suites
```bash
# Run Vitest financial unit tests
npm run test:unit

# Run Independent Financial Oracle tests
npm run test:financial

# Run API automation and security tests
npm run test:api

# Run Database double-entry reconciliation tests
npm run test:db

# Run Controlled Defect demonstrations & regression suite
npm run test:defects

# Run Playwright Browser UI E2E tests
npm run test:e2e

# Run Entire Test Suite (All 28 Playwright + 5 Unit tests)
npm run test:all
```

---

## 8. CI/CD GitHub Actions Pipeline

The pipeline (`.github/workflows/ci.yml`) automatically executes on every commit and pull request:
1. Spins up a containerized **PostgreSQL 15** service.
2. Pushes Prisma schemas and seeds database with realistic portfolio fixtures.
3. Executes unit tests with Vitest.
4. Executes Playwright test suites (Financial, API, Database, Defects, Advanced AI, UI).
5. Generates and uploads the **Playwright HTML Report** and failure traces.

---

## 9. Interview Demonstration Talking Points

- **Independent Oracle**: Explain why importing application code into tests leads to circular validation and how our isolated mathematical oracle guarantees financial truth.
- **Double-Entry Ledger Integrity**: Explain how the reconciliation formula $\sum D - \sum P = \sum \text{Outstanding}$ protects financial ledgers.
- **Optimistic Concurrency Control**: Explain how concurrent payments are guarded against race conditions using version locks.
- **AI Oracle**: Explain how we prevent LLM hallucinations by cross-checking claimed totals against PostgreSQL tables.

---

## 10. Repository Structure

```
fincore-360/
├── .github/workflows/ci.yml       # GitHub Actions CI/CD Pipeline
├── backend/                       # Fastify Node.js TypeScript API
│   ├── prisma/
│   │   ├── schema.prisma          # PostgreSQL / SQLite relational models
│   │   └── seed.ts                # Realistic fintech portfolio fixtures
│   ├── src/
│   │   ├── calculations/          # Financial Calculation Engine
│   │   ├── modules/               # Auth, Customers, Loans, Repayments, Ledger, Reports, AI
│   │   └── server.ts              # Fastify instance & routes
├── frontend/                      # React 18 TypeScript Dashboard (Vite)
│   ├── src/
│   │   ├── services/api.ts        # Typed API Client
│   │   ├── App.tsx                # Dashboard, Loan Origination, Ledger & Defect Simulator
│   │   └── index.css              # Fintech UI styling system
├── tests/                         # Playwright SDET Automation Framework
│   ├── helpers/
│   │   ├── IndependentFinancialOracle.ts  # Independent mathematical test oracle
│   │   ├── ApiClient.ts                   # Playwright APIRequestContext helper
│   │   ├── TestDataFactory.ts             # Boundary test fixtures
│   │   └── pages/                         # Page Object Models (POM)
│   ├── financial/                 # Reducing balance annuity & oracle tests
│   ├── api/                       # API automation, RBAC, and multi-tenant security
│   ├── database/                  # Double-entry ledger reconciliation tests
│   ├── defects/                   # 5 Controlled Defect Demonstrations
│   ├── advanced/                  # Concurrency race conditions & AI validation
│   ├── e2e/                       # Full browser user journey tests
│   └── performance/               # k6 load testing script
├── docs/                          # Comprehensive technical documentation
│   ├── ARCHITECTURE.md            # System architecture & Mermaid diagrams
│   ├── TEST_STRATEGY.md           # SDET test strategy & pyramid breakdown
│   ├── TEST_CASES_AND_DEFECTS.md  # Test case catalog & defect RCA reports
│   ├── FINANCIAL_FORMULAS.md      # Financial mathematics & banking waterfall specs
│   └── INTERVIEW_GUIDE.md         # Interview playbook & demonstration guide
├── playwright.config.ts           # Playwright multi-server configuration
└── package.json                   # Root workspace scripts
```

---

## 11. License
This project is licensed under the MIT License — authored by **Parvinder**.
