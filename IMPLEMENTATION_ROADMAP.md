# Implementation Roadmap: Ledger & Money System

This roadmap details the end-to-end execution path from database models to the premium React frontend, automated testing, and AI integrations.

---

## Roadmap Phases & Milestones

```mermaid
flowchart LR
    M1[M1: Core Arch & Backend Setup] --> M2[M2: E1 Auth & E2 Ledger Engine]
    M2 --> M3[M3: E3 Derived Balances & Proof]
    M3 --> M4[M4: Premium UI/UX Frontend]
    M4 --> M5[M5: Reconciliation & AI Integration]
    M5 --> M6[M6: Test Verification & Delivery]
```

### Milestone 1: Core Architecture & Backend Foundation
- [x] Analyze academic requirements (Gate 0, Gate 1, Gate 2).
- [x] Initialize Git repository with initial project documentation.
- [x] Configure server package structure (`package.json`, environment configurations).
- [x] Setup MongoDB connection with replica-set / standalone auto-detection.
- [x] Implement atomic transaction helper: `server/src/db/withTransaction.js`.

### Milestone 2: Engine E1 (Identity & Access) & Engine E2 (Ledger)
- [x] Build Mongoose schemas (`User`, `Business`, `Account`, `Category`, `Transaction`, `AuditEvent`, `Reconciliation`).
- [x] Setup Engine E1 middleware: `authenticate`, `requireRole`, `requireBusiness`.
- [x] Implement E1 Auth routes: Register, Login, Staff creation, Deactivation, Profile.
- [x] Implement E2 Rule-Checked Records Register (12 Hard rules R-01 to R-12, 4 Soft rules R-13 to R-16).
- [x] Implement E2 Ledger endpoints:
  - `POST /api/transactions` (Income, Expense, Refund, Payment In, Payment Out, Opening)
  - `POST /api/transfers` (Double-entry account transfer)
  - `POST /api/transactions/:id/reverse` (Atomic reversal linked to original)
  - `POST /api/transactions/:id/adjust` (Referenced adjustment)
  - Immutability guard: Explicitly reject `PUT` and `DELETE` on transactions.

### Milestone 3: Engine E3 (Balance, Reconciliation & Report Engine)
- [x] Build Aggregation Pipelines (`balance.pipeline.js`):
  - Account derived balance as of date (`I5`)
  - Running balance drill-down statement with `$setWindowFields` (`I6`)
  - Overall business financial summary (Total In, Total Out, Net Cash Flow, Pending Receivables/Payables)
- [x] Implement Reconciliation Service (`I7`):
  - Compare expected derived balance against physical counted amount.
  - Compute discrepancy and generate reconciliation records.
- [x] Implement CSV Export engine for period ledger statements.

### Milestone 4: Premium Frontend Engineering (React + Vite + Tailwind + Lucide)
- [x] Create modern, responsive frontend application with Linear/Stripe design aesthetics.
- [x] Dark / Light theme toggle with high contrast and accessibility.
- [x] Core Screens & Modules:
  - **Shared Auth Portal:** Login, Registration with automatic Business onboarding, Demo quick-login switch.
  - **Executive Dashboard:** Real-time derived financial cards, Account balance breakdown, Quick cash flow chart, Recent audit activity.
  - **Ledger & Counter Entry:** Rule-validated transaction form (Income, Expense, Refund, Payments, Transfers), Soft warning prompts, Real-time amount in words and paise conversion.
  - **"Can You Prove It?" Drill-Down Modal:** Click any card to inspect the exact mathematical sum, date filters, and running balance proof.
  - **Transactions Master Table:** Multi-faceted filters (Type, Account, Category, Date range, Search), Reversal modal, Adjustment modal.
  - **Accounts & Wallets Hub:** Cash, Bank, and Digital Wallet management, inter-account transfers.
  - **Reconciliation Station:** Physical cash counting calculator, discrepancy analyzer, audit logging.
  - **Audit Trail Viewer:** Immutable chronologically-ordered log of who, what, when, before/after values.
  - **Staff Management:** Role assignment, staff onboarding, deactivation.
  - **Period Reports & CSV Export:** Date-bounded reports with 1-click download.

### Milestone 5: AI Explainer Integration (Google Gemini API)
- [x] Implement server-side Gemini client (`gemini.service.js`).
- [x] Controlled prompt templates grounded strictly in authorized ledger summary metrics.
- [x] Financial health evaluation, cash-flow anomaly detection, discrepancy explanations.
- [x] Fallback rule-based financial analysis engine if external API key is absent.

### Milestone 6: Quality Assurance & Verification
- [x] Implement comprehensive automated test suite (Jest/Supertest/Mocha):
  - Unit tests for all numeric boundaries (R-01, R-02, R-04, R-09, R-11, R-13, R-14).
  - Multi-tenancy isolation tests (User A cannot access User B data).
  - Immutability tests (PUT/DELETE return 405/403).
  - Mathematical proof test: `closingBalanceMinor` strictly equals `balanceMinor`.
- [x] Complete development progress tracking and build verification.
