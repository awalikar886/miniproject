# Project Analysis: E-Commerce Website for Local Businesses Using MERN — Ledger & Money System

## Executive Summary
- **Institution:** KLE Technological University, Department of Bachelor of Computer Applications
- **Team Members:**
  - Akash Walikar (01FE24BCA141)
  - Pothishwar (01FE24BCA147)
  - Furkhan (01FE24BCA144)
  - Pranav K (01FE24BCA173)
- **Academic Theme:** Theme 3 · Ledger and Money Systems for Local Businesses
- **Core Problem Statement:** Local businesses (grocery stores, boutiques, electronics shops, bakeries) cannot explain or mathematically prove how their money balances were calculated because income, expenses, refunds, payments, and credit dues are scattered across notebooks, spreadsheets, and separate payment apps. 
- **Central Question:** *"Where did this balance come from, and can you prove it?"*

---

## 1. Project Objectives & Core Purpose
1. **Mathematical Verifiability:** Eliminate standalone editable balances. Every balance displayed in the application is dynamically derived from immutable, posted transactions.
2. **Strict Immutability & Auditability:** No hard updates (`PUT`) or hard deletes (`DELETE`) are permitted on posted transactions. Every adjustment is handled via an explicit, linked reversal or adjustment entry, with a corresponding cryptographic/structured audit trail.
3. **Multi-Tenant Data Isolation:** Enforce server-side tenancy where users belong strictly to their business; requests can never cross-pollinate data between businesses.
4. **Rule-Governed Validation:** Enforce 16 explicit business rules (12 Hard blocking rules, 4 Soft warning rules) prior to persisting any transaction.
5. **Drill-Down Proof System:** Provide instant interactive drill-down from any period or account balance to its underlying chronological ledger entries and running balance calculation (`$setWindowFields`).
6. **AI-Powered Explainer:** Integrate Google Gemini API to translate complex ledger summaries, cash flow movements, and reconciliation discrepancies into clear, natural-language business insights.

---

## 2. Key Stakeholders & Impact Analysis
| Stakeholder | Role in System | Current Pain Point (AS-IS) | Solution in Ledger System (TO-BE) |
| :--- | :--- | :--- | :--- |
| **Business Owner** | Full operational control, cash flow monitoring, staff management | Cannot trust figures; loses hours reconciling cash and bank books; suffers unpaid dues | Real-time derived balances, reconciliation tools, staff oversight, exportable period reports |
| **Staff / Cashier** | Counter sales, expense entries, customer refunds | Enters data multiple times; blamed for cash mismatches; wrong inputs accepted | Simplified quick-entry counter, instant validation, refund tracking against original sales |
| **Accountant / Auditor** | Periodic verification, tax preparation, reconciliation | Receives manipulated/edited records; cannot verify historical origins of numbers | Complete audit event trail, exportable CSVs, mathematically provable balance drill-downs |
| **Customers & Suppliers** | Transacts with local merchant (credit, payment, refund) | Arguments over unpaid dues or refund amounts without proof | Referenced receipts, exact transaction IDs, transparent history |
| **Platform Admin** | Platform stability, business registration, tenant oversight | No single audit view across businesses; unable to investigate suspicious activity | Platform-wide audit logs, business status toggle, read-only analytics |

---

## 3. AS-IS vs. TO-BE Workflow Analysis
```
[AS-IS Flow]
Money Event -> Written in fragmented notebook/sheet -> Manual totals calculated by owner ->
Mismatches fixed by OVERWRITING or DELETING entries -> Balance reported without proof ->
Disputes & doubts settled from memory.

[TO-BE Flow]
Money Event -> Authenticated entry in Ledger -> Strict Rule Check (R-01 to R-16) ->
Passed: Saved as Final (Immutable) + Audit Event Written ->
Balance Computed Dynamically from Saved Entries ->
Click Any Balance -> Drill-Down View (Proof of every paisa) ->
Mistakes corrected ONLY via Linked Reversals / Adjustments.
```

---

## 4. Current State & Gap Analysis
- **Existing Assets:** Project orientation deck, Gate 0 synopsis, Gate 1 requirements specification, Gate 2 system architecture & interface contract, and ER diagrams.
- **Identified Gaps to Implement:**
  - Need complete modular Node.js/Express backend conforming to Engines E1, E2, and E3.
  - Need Mongoose schemas with indexed integer paise (`amountMinor`) and uniqueness constraints.
  - Need atomic transaction boundaries with `withTransaction` for multi-document operations and audit log synchronization.
  - Need modern, premium SaaS UI built with React + Vite + Tailwind CSS + Lucide Icons featuring both Dark and Light modes, responsive layouts, animated transitions, and interactive financial charts.
  - Need comprehensive automated test suite testing boundary conditions (R-01 through R-16, AC-01 through AC-15).
  - Need Google Gemini AI integration for natural language explanation of ledger summaries and reconciliation anomalies.

---

## 5. Security & Architectural Risk Mitigation
1. **Integer Representation:** All currency amounts stored as `Int64` in paise (e.g. ₹100.50 = 10050 paise) eliminating IEEE 754 floating-point drift.
2. **Access Control:** Centralized JWT verification with backend role validation (`OWNER`, `STAFF`, `ADMIN`) and business ownership enforcement (`req.ctx.businessId`).
3. **Idempotency Protection:** Support `idempotencyKey` per transaction to prevent double posting over unstable network connections.
4. **Reversal Locking:** Sparse unique index on `reversesEntryId` ensuring an entry cannot be reversed more than once.
