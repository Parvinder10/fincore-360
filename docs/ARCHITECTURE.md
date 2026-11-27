# FINCORE 360 — System & Quality Architecture

## 1. High-Level System Architecture

FINCORE 360 is built as an enterprise-grade fintech loan origination, servicing, and double-entry accounting platform paired with an automated SDET verification ecosystem.

```mermaid
flowchart TB
    subgraph Client Layer
        Browser["React 18 + TypeScript SPA<br/>Vite • Lucide Icons • Tailwind CSS"]
        SDET["Playwright Automation Framework<br/>POM • APIRequestContext • Test Fixtures"]
    end

    subgraph API Gateway & Service Layer
        Fastify["Fastify v4 + TypeScript<br/>JWT Auth • CORS • Swagger OpenAPI"]
        Engine["Financial Calculation Engine<br/>Reducing Balance Annuity • Waterfall Allocation"]
        AI["AI Financial Briefing & Oracle<br/>Hallucination Detection Engine"]
    end

    subgraph Data & Ledger Layer
        Prisma["Prisma ORM v5"]
        Postgres[("PostgreSQL 15 / SQLite Engine<br/>Organizations • Users • Customers<br/>Loans • Schedules • Transactions (Ledger)")]
    end

    Browser -->|REST API / Bearer JWT| Fastify
    SDET -->|UI Automation / Chromium| Browser
    SDET -->|API Testing & Oracle Checks| Fastify

    Fastify --> Engine
    Fastify --> AI
    Fastify --> Prisma
    Prisma --> Postgres
```

---

## 2. Double-Entry Accounting & Ledger Integrity Model

In financial systems, loan balances must never be mutated without an immutable, corresponding ledger entry. FINCORE 360 implements strict double-entry ledger bookkeeping.

```mermaid
sequenceDiagram
    autonumber
    actor Officer as Loan Officer / Borrower
    participant API as Repayment Service
    participant Engine as Waterfall Allocation Engine
    participant DB as Prisma Transaction Lock
    participant Ledger as Immutable Ledger (Transactions)
    participant Loan as Loan Master Record

    Officer->>API: POST /api/repayments (Loan ID, Amount, Idempotency Key)
    API->>API: Verify Idempotency Key (Reject duplicates with 409)
    API->>Engine: Allocate Repayment (Waterfall: Fee -> Interest -> Principal)
    Engine-->>API: Return Allocation (FeePaid, InterestPaid, PrincipalPaid, NewBalances)
    
    API->>DB: Begin Atomic Database Transaction
    DB->>Loan: Check Optimistic Version (Version == ExpectedVersion)
    DB->>Loan: Update Outstanding Balances & Increment Version
    DB->>Ledger: Insert Transaction Record (DISBURSEMENT / REPAYMENT / REVERSAL)
    DB->>API: Commit Transaction
    API-->>Officer: 200 OK (Repayment Receipt & Updated Facility)
```

---

## 3. The Double-Entry Ledger Equation

The fundamental accounting assertion verified continuously by the automation suite is:

$$\sum \text{Disbursements} - \sum \text{Principal Repayments} = \sum \text{Outstanding Principal}$$

If this equation does not hold within a $\$0.02$ tolerance (accounting for floating penny adjustments), the system immediately detects and flags a ledger discrepancy.

---

## 4. Multi-Tenant Isolation Architecture

FINCORE 360 partitions all financial assets by Organization (`organizationId`).

- **Tenant Isolation**: Every database query (`Customer`, `Loan`, `RepaymentSchedule`, `Transaction`, `AuditLog`) is strictly scoped by `organizationId` decoded from verified JWT claims.
- **Cross-Tenant Attack Prevention**: Automated security tests verify that a user in Organization A attempting to read, update, or disburse funds for a facility in Organization B receives an immediate `404 Not Found` or `403 Forbidden`.

---

## 5. Optimistic Concurrency Control (OCC)

To prevent race conditions during simultaneous repayment processing, loans maintain an integer `version` field.
When two repayment requests execute concurrently:
1. The first transaction reads version $N$, commits, and updates version to $N+1$.
2. The second transaction attempting to commit with version $N$ detects a concurrency conflict and is rejected or retried cleanly with HTTP `409 Concurrency Conflict`.
