# Lekha: The Ledger and Money System

> **Department of Bachelor of Computer Applications (BCA) · KLE Technological University, Hubballi**  
> **Theme 3 · Ledger and Money Systems for Local Businesses**  
> **Central Question:** *"Where did this balance come from, and can you prove it?"*

A full-stack, multi-tenant, **append-only financial ledger and cash-management system** built for local retail businesses (provision stores, boutiques, electronics shops, bakeries, hardware stores) using the **MERN stack (MongoDB, Express.js, React 18, Node.js)**.

### Team Contributors
- **Akash Walikar** (`01FE24BCA141`)
- **Pothishwar** (`01FE24BCA147`)
- **Furkhan** (`01FE24BCA144`)
- **Pranav K** (`01FE24BCA173`)

---

## Key Features

- **Immutable Append-Only Ledger:** In-place edits (`PUT`/`PATCH`) and deletions (`DELETE`) on posted entries are permanently blocked with `HTTP 405 Method Not Allowed`. Mistakes are corrected exclusively via linked **Reversals** and **Adjustments**.
- **Exact Integer Paise Precision:** Every monetary value (`amountMinor`, `monthlySalaryMinor`) is stored as an integer in paise (`₹1 = 100 paise`), eliminating floating-point rounding drift.
- **Derived Balances & Mathematical Proof:** No balance is ever stored as an editable field. Balances are computed dynamically via MongoDB aggregation pipelines, and the **Proof & Statement** engine verifies `Opening + Inflow − Outflow = Closing` using `$setWindowFields`.
- **17 Business Validation Rules (`R-01`–`R-17`):**
  - **12 Hard Blocking Rules (`R-01`–`R-12`):** Positive integer bounds, max ₹1 Cr, max 2 decimals, valid/non-future dates, tenant ownership, linked refund caps (excluding reversed refunds), and RBAC checks.
  - **5 Soft Warning Rules (`R-13`–`R-17`):** Large amount check, backdated entry check, smart duplicate detection (matching account, date, category, amount, type, description, customer name, and reference while ignoring reversed entries), missing payment reference check, and insufficient/negative balance guard.
- **Multi-Owner Store Isolation:** Each store owner gets an isolated workspace (separate accounts, categories, staff, ledger, and audit trail) with optional store-name updates on sign-in.
- **Auto-Generating Receipt Numbers:** Leaving Receipt / Bill # blank automatically assigns sequential daily references (`RCP-YYYYMMDD-0001`, `EXP-...`, `REF-...`, `PAY-...`, `TRF-...`, `OPN-...`), while preserving custom numbers and `R-15` duplicate checks.
- **Pending Dues & One-Click Settlement:** Required customer/supplier name + optional phone number on `PENDING` credit entries, clickable **Customer Credit Dues** & **Supplier Payables** modals on the Dashboard, and full/partial linked settlements (`PAYMENT_IN` / `PAYMENT_OUT`).
- **Staff & Salary Payroll:** Manage staff designations and monthly salaries in integer paise, post wage payouts directly to the ledger, and track reversal-aware monthly payment history.
- **Physical Cash Reconciliation:** Denomination-by-denomination drawer tally compared against exact derived balance in paise, committing immutable `MATCHED` / `DISCREPANCY` audit records.
- **Print-Ready PDF Financial Reports:** Generate downloadable A4 PDF period reports (`jspdf` + `jspdf-autotable`) with KPI summaries, pending dues, account closing positions, and transaction details.
- **Instant Live-Refresh UI & Audit Trail:** Global `dataVersion` state refresh updates all dashboards, accounts, statements, and ledgers immediately after every input without manual page reloads.

---

## System Architecture: Three Backend Engines

```text
[ React 18 + Vite + Tailwind CSS Client ]
                   │
                   ▼ HTTP / JSON (Bearer JWT)
        [ Express.js REST Gateway ]
                   │
     ┌─────────────┼─────────────┐
     ▼             ▼             ▼
[ Engine E1 ] [ Engine E2 ] [ Engine E3 ]
Identity &     Ledger Core    Balance & Proof
Access         • R-01..R-17   • Derived Sum (I5)
• JWT 8h Auth  • Immutability • $setWindowFields
• RBAC & Multi • Auto Receipt • Reconciliation
  Store Tenant • Reversals /  • Audit Trail
• Staff/Salary   Settlements  • PDF Reports
     └─────────────┬─────────────┘
                   ▼
         [ withTransaction() ]
   (Atomic Replica Set Transactions)
                   ▼
            [ MongoDB Atlas ]
```

---

## Quick Start

### 1. Prerequisites
- **Node.js** v18+ (tested on Node v24)
- **npm** v9+
- Optional: **MongoDB Atlas** or local MongoDB URI. *(If omitted, the server automatically falls back to an embedded `MongoMemoryServer` for local testing.)*

### 2. Environment Configuration
Create `server/.env` (never commit `.env` to Git):
```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
```

### 3. Install & Build
```powershell
npm --prefix server install
npm --prefix client install
npm --prefix client run build
```

### 4. Run the Application
```powershell
cd server
node src/server.js
```
Open **`http://localhost:5000`** in your browser.

---

## Testing

Run the full automated Jest + Supertest suite (isolated in-memory MongoDB):
```powershell
npm --prefix server test
```
Latest verified run: **7/7 test suites, 27/27 tests passed** (covering auth/RBAC, immutability, multi-tenant isolation, `R-01`–`R-17` rules, balance proofs, reconciliation, staff salary, pending settlements, auto-receipts, and security regressions).

---

## Documentation & Diagrams

- [PROJECT_REPORT.pdf](PROJECT_REPORT.pdf) — Full 19-page academic report (KLE Technological University BCA format) with full-width draw.io diagrams and non-zero UI snapshots
- [APP_OPTIONS_GUIDE.pdf](APP_OPTIONS_GUIDE.pdf) — Option-by-option user guide
- [HOW_IT_WORKS.pdf](HOW_IT_WORKS.pdf) — Architecture and workflow walkthrough
- [`diagrams/`](diagrams/) — Editable `.drawio` source files for all 8 system diagrams (Block, Use Case, DFD L0/L1, Class, Sequence, ER, State Transition)
- `Updated_01`–`Updated_06` PDFs & [`Updated_DOCX/`](Updated_DOCX/) — Updated Synopsis and Gate 0–4 documents

---

## Tech Stack
- **Frontend:** React 18, Vite 5, Tailwind CSS 3, Lucide Icons, `jspdf`, `jspdf-autotable`
- **Backend:** Node.js, Express.js 4, Mongoose 8, `bcryptjs`, `jsonwebtoken`
- **Database:** MongoDB Atlas (Replica Set with ACID transactions)
- **Testing:** Jest 29, Supertest 7, `mongodb-memory-server`
- **Deployment:** Ready for **Railway** (`railway.json`) and **Vercel** (`vercel.json`)
