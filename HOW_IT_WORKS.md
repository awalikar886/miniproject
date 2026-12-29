# How It Works & User Guide

**Project:** E-Commerce Website for Local Businesses Using MERN — Ledger & Money Systems  
**Central Question:** *"Where did this balance come from, and can you prove it?"*  
**Live Local URL:** `http://localhost:5000`

---

## 1. Core Design Principles

Unlike simple expense trackers that let users edit a stored `balance` number directly, this system enforces four accounting invariants:

1. **Derived Balances (No Static Balance Field):**  
   Every account balance is computed live from immutable transaction records using MongoDB aggregation (`SUM(IN) - SUM(OUT)` for `SETTLED` entries).
2. **Append-Only Immutable Ledger:**  
   Posted transactions can **never** be updated or deleted (`PUT`, `PATCH`, and `DELETE` return `HTTP 405 IMMUTABLE_RECORD`). Mistakes are corrected with linked **Reversal** or **Adjustment** entries.
3. **Exact Paisa Precision (`amountMinor`):**  
   Every amount is stored as an integer in paise (e.g., `₹500.50` → `50050`) to eliminate floating-point rounding bugs.
4. **Full Auditability & Multi-Tenancy:**  
   Every action belongs strictly to one business (`businessId`), checks the user's role (`OWNER`, `STAFF`, `ADMIN`), and writes an audit trail record.

---

## 2. How the System Works (Architecture Flow)

```mermaid
flowchart LR
    UI["React + Vite Client<br/>(Dashboard, Counter, Ledger, Proof)"]
    API["Express REST API<br/>(Port 5000)"]
    E1["Engine E1: Auth & RBAC<br/>(/api/auth)"]
    E2["Engine E2: Ledger Core<br/>(/api/ledger + Rules R-01..R-16)"]
    E3["Engine E3: Balance & Proof<br/>(/api/balance + $setWindowFields)"]
    ADM["Admin & Audit<br/>(/api/admin)"]
    DB[("MongoDB Atlas<br/>(Replica Set Transactions)")]

    UI -->|"/api/* + JWT Bearer"| API
    API --> E1
    API --> E2
    API --> E3
    API --> ADM
    E1 --> DB
    E2 --> DB
    E3 --> DB
    ADM --> DB
```

### What Happens When You Record a Transaction
1. The frontend sends the entry payload (with an `idempotencyKey` to prevent accidental double-posting) to `POST /api/ledger/transactions`.
2. **Engine E1** verifies the JWT token, business scope (`businessId`), and role permissions.
3. **Engine E2** runs the validation engine (`server/src/modules/ledger/ledger.validators.js`):
   - **Hard Rules (`R-01`–`R-12`):** Reject invalid entries immediately.
   - **Soft Rules (`R-13`–`R-16`):** Pause and return warnings (`SOFT_WARNING`) so the user can review and confirm before saving.
4. The validated transaction is written to MongoDB inside a transaction session (when connected to a Replica Set such as MongoDB Atlas) using integer paise (`amountMinor`).
5. **Engine E3** immediately reflects the new entry in derived balances, running-balance statements, reconciliation views, and CSV reports.

---

## 3. How to Use Each Screen

### Step 1: Sign In (`/login` or `/register`)
- Open `http://localhost:5000`.
- Use one of the **pre-seeded demo accounts** (or click the demo switcher buttons on the login page):

| User | Role | Email | Password |
| :--- | :--- | :--- | :--- |
| **Akash Walikar** | `OWNER` | `akash@store.com` | `Password@123` |
| **Pothishwar** | `STAFF` | `pothishwar@store.com` | `Password@123` |
| **Furkhan** | `OWNER` | `furkhan@boutique.com` | `Password@123` |
| **KLE Evaluator** | `ADMIN` | `admin@kletech.ac.in` | `Password@123` |

- Or register a brand-new isolated business on `/register`.

### Step 2: Dashboard (`/`)
- View derived **Total Cash & Bank**, **Period Income / Expenses / Refunds**, **Net Cash Flow**, **Customer Dues**, and **Supplier Payables**.
- Click **"Prove Balance"** on an account card to open the audit proof breakdown showing the exact entries that produced that number.
- Use the **Quick Entry** button in the top navbar from any screen to record a transaction quickly.

### Step 3: Counter Entry (`/counter`)
- Designed for fast shop-counter billing:
  - Choose transaction type (`SALE`, `EXPENSE`, `REFUND`, `PAYMENT_IN`, `PAYMENT_OUT`, etc.).
  - Tap quick-add buttons (`₹50`, `₹100`, `₹200`, `₹500`, `₹1000`, `₹2000`) or enter an exact amount.
  - Select payment method (`CASH`, UPI, Card, Bank), account, and settlement status (`SETTLED` vs pending credit/dues).
  - For **Refunds**, select the original sale ID (`reversesEntryId`) — the system prevents refunding more than the remaining sale balance (`R-08`, `R-09`).
  - If a soft warning pops up (large amount, duplicate within 10 minutes, backdated > 30 days, or missing payment reference), review and confirm to save.

### Step 4: Ledger Book (`/ledger`)
- Browse and filter every immutable transaction for your business.
- Notice there are **no Edit or Delete buttons** — saved records are permanently locked.
- For **Owners (`OWNER`)**, click:
  - **Reverse** (`POST /api/ledger/transactions/:id/reverse`) to create an equal-and-opposite offsetting entry.
  - **Adjust** (`POST /api/ledger/transactions/:id/adjust`) to post a linked corrective adjustment.
- Record **Transfers** (`POST /api/ledger/transfers`) between two accounts (e.g., Cash Drawer → Bank Account). Both legs post atomically.

### Step 5: Accounts (`/accounts`)
- View all accounts (Cash, Bank, UPI, etc.) with their live derived balances.
- Owners can create new accounts and categories.

### Step 6: Proof Statement (`/statement`)
- Answers *"Where did this balance come from, and can you prove it?"*
- Pick an account and date range to run the MongoDB `$setWindowFields` pipeline (`GET /api/balance/accounts/:id/statement`).
- Displays every settled entry in chronological order with its **running balance**, confirming the closing balance matches the account's derived balance down to the last paisa.

### Step 7: Cash Reconciliation (`/reconciliation`)
- Physically count the cash in the drawer.
- Enter the **actual counted cash** against the selected account.
- The system computes:  
  `Variance = Counted Amount − Derived Ledger Balance`
- Saves a permanent reconciliation snapshot (`POST /api/balance/reconciliations`) and logs any shortage/overage history.

### Step 8: Reports & CSV Export (`/reports`)
- View period summaries and download an RFC-4180 CSV export via `GET /api/balance/export-csv` for spreadsheets or tax filing.

### Step 9: Audit Trail (`/audit`), Staff (`/staff`), & Admin Portal (`/admin`)
- **Audit Trail (`/audit`):** Read-only chronological event log of actions across the business (`GET /api/admin/audit-events`).
- **Staff Management (`/staff`, Owner only):** Create counter staff accounts and activate/deactivate their access.
- **Admin Portal (`/admin`, Admin only):** View all tenant businesses and toggle their active status (`GET /api/admin/businesses`, `PATCH /api/admin/businesses/:id/status`).

---

## 4. Validation Rules Reference (`R-01` to `R-16`)

Implemented in [`server/src/modules/ledger/ledger.validators.js`](file:///e:/Mini%20project/server/src/modules/ledger/ledger.validators.js).

### Hard Rules (Always Block Invalid Entries)

| Rule | What It Enforces |
| :--- | :--- |
| **R-01** | Amount must be greater than `0` (use type instead of negative numbers) |
| **R-02** | Amount must be an integer in paise, between `₹0.01` and `₹1,00,00,000`, with max 2 decimals |
| **R-03** | Date (`occurredOn`) is required and must be a valid calendar date |
| **R-04** | Date cannot be in the future |
| **R-05** | Reserved in `HARD_RULES` (no separate check currently implemented in `ledger.validators.js`) |
| **R-06** | Transaction `type` must be valid (`OPENING`, `SALE`, `EXPENSE`, `REFUND`, `PAYMENT_IN`, `PAYMENT_OUT`, `TRANSFER`, `ADJUSTMENT`, `REVERSAL`) and `categoryId` (if given) must be active and belong to the business |
| **R-07** | Target `accountId` must exist and belong to the user's business (tenant isolation) |
| **R-08** | A `REFUND` must reference an existing `SALE` of the same business (`reversesEntryId`) |
| **R-09** | Total refunds against a sale cannot exceed the remaining refundable amount |
| **R-10** | Saved entries cannot be updated or deleted (`HTTP 405`) |
| **R-11** | `description` must be 1–200 characters; `reference` at most 50 characters |
| **R-12** | Role restriction (`STAFF` cannot post `OPENING` entries) |

### Soft Rules (Warn First, Allow After Confirmation)

| Rule | Trigger Condition |
| :--- | :--- |
| **R-13** | Large amount exceeding `₹1,00,000` |
| **R-14** | Backdated entry older than 30 days |
| **R-15** | Possible duplicate (same type, amount, and category posted within the last 10 minutes) |
| **R-16** | `PAYMENT_IN` or `PAYMENT_OUT` recorded without a trace `reference` |

---

## 5. Roles & Access Control

| Action | `OWNER` | `STAFF` | `ADMIN` |
| :--- | :---: | :---: | :---: |
| Record sales, expenses, refunds, payments | ✅ | ✅ | — |
| Post `OPENING` balance entries (`R-12`) | ✅ | ❌ | — |
| Reverse or adjust posted entries | ✅ | ❌ | — |
| Create accounts & categories | ✅ | ❌ | — |
| Manage staff accounts | ✅ | ❌ | — |
| View statements, reconciliation, and reports | ✅ | ✅ | — |
| View audit events | ✅ | Business-scoped | Global |
| Manage all tenant businesses | ❌ | ❌ | ✅ |

---

## 6. REST API Quick Reference

### Auth (`/api/auth`)
- `POST /api/auth/register` — Register business + owner
- `POST /api/auth/login` — Sign in and receive JWT token
- `GET /api/auth/profile` — Current user & business profile
- `GET /api/auth/staff` — List staff (`OWNER`, `ADMIN`)
- `POST /api/auth/staff` — Create staff (`OWNER`)
- `PATCH /api/auth/staff/:staffId/status` — Enable/disable staff (`OWNER`)

### Ledger (`/api/ledger`)
- `POST /api/ledger/transactions` — Create entry (rules `R-01`–`R-16`)
- `POST /api/ledger/transfers` — Atomic double-entry transfer
- `POST /api/ledger/transactions/:id/reverse` — Linked reversal (`OWNER`)
- `POST /api/ledger/transactions/:id/adjust` — Linked adjustment (`OWNER`)
- `GET /api/ledger/transactions` & `GET /api/ledger/transactions/:id` — Query ledger
- `GET /api/ledger/accounts` & `POST /api/ledger/accounts` (`OWNER`)
- `GET /api/ledger/categories` & `POST /api/ledger/categories` (`OWNER`)
- `PUT / PATCH / DELETE /api/ledger/transactions/*` — **Always `405 IMMUTABLE_RECORD`**

### Balance, Proof & Reports (`/api/balance`)
- `GET /api/balance/accounts/:id/balance` — Derived account balance
- `GET /api/balance/accounts/:id/statement` — Running-balance drill-down statement
- `GET /api/balance/summary` — Period dashboard summary
- `POST /api/balance/reconciliations` & `GET /api/balance/reconciliations` — Drawer reconciliation
- `GET /api/balance/export-csv` — CSV export

### Admin & Audit (`/api/admin`)
- `GET /api/admin/audit-events` — Audit trail
- `GET /api/admin/businesses` & `PATCH /api/admin/businesses/:id/status` — Tenant management (`ADMIN`)

---

## 7. Quick Demo Walkthrough (For Evaluation / Viva)

1. Log in as **Akash Walikar** (`akash@store.com` / `Password@123`).
2. Open **Dashboard** and note the total cash & bank balance.
3. Click **Prove Balance** on an account (or open **Statement**) to show every transaction adding up to the exact balance.
4. Go to **Counter Entry** and record a `SALE` for `₹500`. Try submitting the same `₹500` sale again immediately to demonstrate soft-warning duplicate detection (`R-15`).
5. Go to **Ledger**, attempt to edit/delete conceptually (explain `HTTP 405`), then click **Reverse** on the test entry to prove corrections leave a full audit trail.
6. Open **Reconciliation**, enter a counted cash value that differs by `₹50`, and show the calculated variance being recorded.
7. Open **Reports** and export the period CSV statement (`GET /api/balance/export-csv`).
8. Log out and sign in as **Furkhan** (`furkhan@boutique.com`) to prove strict multi-tenant data isolation (Furkhan cannot see Akash's entries), then as **KLE Evaluator** (`admin@kletech.ac.in`) to view global tenant status and audit logs.
