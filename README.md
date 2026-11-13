# E-Commerce Website for Local Businesses Using MERN — Ledger & Money System

> **Department of Bachelor of Computer Applications · KLE Technological University, Hubballi**  
> **Theme 3 · Ledger and Money Systems for Local Businesses**  
> **Central Question:** *"Where did this balance come from, and can you prove it?"*

### Project Contributors (Team Members)
- **Akash Walikar** (01FE24BCA141)
- **Pothishwar** (01FE24BCA147)
- **Furkhan** (01FE24BCA144)
- **Pranav K** (01FE24BCA173)

---

## 🌟 Executive Overview
Traditional retail cash recording (scattered across physical diaries, loose Excel spreadsheets, and fragmented UPI notification logs) fails to answer the fundamental audit question: **"Can you mathematically prove where this balance originated?"**

This application delivers a commercial-grade, multi-tenant Ledger and Money System for local businesses (provisions, boutiques, electronics, bakeries) built on the MERN stack with strict mathematical invariants:
1. **Derived Balances:** Balances are never stored as editable numbers; they are dynamically derived on-the-fly via MongoDB aggregation pipelines (`I5`).
2. **Immutable Append-Only Ledger:** No `PUT` or `DELETE` endpoints exist for posted financial transactions. Corrections are strictly posted as linked reversal or adjustment entries (`I4`, `FR-10`).
3. **Paisa Precision (`amountMinor`):** All financial figures are stored as 64-bit integers in minor units (paise), eliminating floating-point rounding errors.
4. **Drill-Down Proof System:** Clicking any balance opens a chronological audit statement with running balances calculated via `$setWindowFields` (`I6`), demonstrating that the closing balance equals the derived balance to the paisa.
5. **Rule-Checked Register:** Enforces 12 Hard blocking rules (`R-01` to `R-12`) and 4 Soft warning rules (`R-13` to `R-16`).
6. **AI Financial Diagnostics:** Integrated Google Gemini 1.5/2.0 API to generate natural language CFO-grade financial evaluations and anomaly warnings.

---

## 🏛️ System Architecture: The Three Engines

```
[ React + Vite Client (Tailwind CSS, Lucide Icons) ]
                         │
                         ▼ HTTPS / REST
            [ Express.js REST Gateway ]
                         │
     ┌───────────────────┼───────────────────┐
     ▼                   ▼                   ▼
[ Engine E1 ]       [ Engine E2 ]       [ Engine E3 ]
Identity & Access   Ledger Core         Balance & Reports
• JWT 8h Auth       • Rules (R-01..16)  • Derived Balances (I5)
• Tenancy Guards    • Single & Double   • Proof Statements (I6)
• Role RBAC         • Atomic Reversals  • Reconciliation (I7)
• Staff Control     • Adjustment Proof  • Gemini Explainer (FR-20)
     └───────────────────┬───────────────────┘
                         ▼
             [ withTransaction Helper ]
       (Atomic Multi-Doc Session Transactions)
                         ▼
               [ MongoDB Database ]
```

---

## 🚀 Quick Start Guide

### 1. Prerequisites
- **Node.js**: v18+ (tested on Node v24)
- **npm**: v9+
- Optional: MongoDB URI (Atlas or Local). *If omitted, the server automatically starts a zero-config in-memory replica set (`MongoMemoryReplSet`) with full multi-document transaction support!*

### 2. Environment Configuration
Create a `.env` file in the root or `server/` directory:
```env
PORT=5000
MONGODB_URI=
JWT_SECRET=local-business-ledger-dev-secret-key-3.8
GEMINI_API_KEY=
```

### 3. Installation
```powershell
# Install server dependencies
cd server
npm install

# Install client dependencies
cd ../client
npm install
```

### 4. Running the Application
You can run the full-stack system in either development mode or unified production mode:

#### Option A: Unified Full-Stack Mode (Single Port)
The production React frontend has been built into `client/dist`. The backend automatically serves the API and the React application:
```powershell
cd server
npm start
```
Open **`http://localhost:5000`** in any browser.

#### Option B: Development Mode (Vite Hot-Reload)
Run the server and client concurrently in two terminals:
- **Terminal 1 (Backend):**
  ```powershell
  cd server
  npm run dev
  ```
- **Terminal 2 (Frontend):**
  ```powershell
  cd client
  npm run dev
  ```
Open **`http://localhost:3000`**.

---

## 🔑 Academic Evaluation Demo Accounts
The database automatically seeds realistic demo records on startup for instant evaluation:

| Persona | Name | Email | Password | Role | Entity Context |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Grocery Owner** | Akash Walikar | `akash@store.com` | `Password@123` | `OWNER` | KLE Heritage Mart (Provisions) |
| **Counter Cashier** | Pothishwar | `pothishwar@store.com` | `Password@123` | `STAFF` | KLE Heritage Mart (Cashier) |
| **Tech Store Owner**| Furkhan | `furkhan@boutique.com` | `Password@123` | `OWNER` | Hubballi Tech & Electronics |
| **Platform Admin** | KLE Admin | `admin@kletech.ac.in` | `Password@123` | `ADMIN` | Platform Wide Audit & Moderation |

> *Tip: The Login page features 1-click Quick Login chips for all four personas.*

---

## 🧪 Automated Test Suite (100% Passing)
The project includes a comprehensive automated test suite testing boundary conditions, multi-tenancy, immutability, and derived balance proofs.

To run tests:
```powershell
cd server
npm test
```

### Test Results Breakdown:
- **`tests/auth.test.js`**:
  - `AC-01`: Duplicate email registration is refused with 409 `EMAIL_IN_USE`.
  - `AC-02`: Valid credentials return 8-hour JWT; invalid credentials refused with 401.
  - `AC-03`: Role-based access control (Staff blocked from owner endpoints with 403 `FORBIDDEN`).
- **`tests/ledger.test.js`**:
  - `AC-06 & NFR-05`: Immutability guard - `PUT` and `DELETE` on transactions return 405 `IMMUTABLE_RECORD`.
  - `AC-13 & NFR-11`: Tenancy isolation - User of Business A posting to Business B is rejected (`R-07`).
  - `AC-08`: Correction of wrong entry (450 to 540) leaves original and adjustment entry intact.
- **`tests/balance.test.js`**:
  - `AC-10`: Income 1,000, Expense 400, Refund 100 derives net balance of 500.00 to the paisa.
  - `AC-11 & Sec 6.4`: Proof Property - Statement closing balance equals derived balance query.
  - `AC-14`: Reconciliation displays discrepancy of ₹200 (short) when counted 11,800 vs 12,000 recorded.
- **`tests/rules.test.js`**:
  - `R-01`: `amount > 0` boundary (-0.01 and 0.00 rejected, 0.01 accepted).
  - `R-02`: Maximum ₹1 Crore boundary (1,00,00,000 accepted, 1,00,00,000.01 rejected).
  - `R-02`: Decimal boundary (2 decimals accepted, 3 decimals rejected).
  - `R-04`: Future date boundary (today accepted, tomorrow rejected).
  - `R-11`: Description length (1 and 200 accepted, 0 and 201 rejected).
  - `R-08 & R-09`: Refund limit (Sale 500, earlier refund 200 -> 300 accepted, 300.01 rejected).
  - `R-13`: Soft rule large amount (> ₹1,00,000 warning triggered).

---

## 📐 Mathematical Proof Formulation (Gate 2 Section 6)

### Balance Derivation Query (Interface I5)
$$\text{Balance}(\text{account}, \text{asOf}) = \sum_{\substack{\text{settlement}=\text{SETTLED} \\ \text{direction}=\text{IN} \\ \text{occurredOn} \le \text{asOf}}} \text{amountMinor} - \sum_{\substack{\text{settlement}=\text{SETTLED} \\ \text{direction}=\text{OUT} \\ \text{occurredOn} \le \text{asOf}}} \text{amountMinor}$$

### Statement Chronological Running Balance (Interface I6)
$$\text{RunningBalance}_i = \text{OpeningBalance} + \sum_{j=1}^i (-1)^{\mathbb{I}(\text{direction}_j = \text{OUT})} \cdot \text{amountMinor}_j$$

### The "Can You Prove It?" Invariant
$$\text{closingBalanceMinor}_{\text{statement}} \equiv \text{balanceMinor}_{\text{balance derivation}}$$
If this equality does not hold, the system rejects reconciliation and flags an internal discrepancy.

---

## 🛡️ Information Security Highlights
- **Password Protection:** bcrypt hashing with salt work factor 10.
- **Session Tokens:** Stateless, tamper-proof JSON Web Tokens with 8-hour expiry.
- **Strict Tenant Scoping:** All operations derive `businessId` directly from cryptographic token claims (`req.ctx.businessId`), completely ignoring any client request body spoofing.
- **Synchronous Audit Logging:** Written in the exact same database transaction boundary as financial movements.

---

## 📁 Repository Structure
```
├── client/                     # Premium React 18 + Vite + Tailwind Frontend
│   ├── src/
│   │   ├── api/                # REST clients (auth, ledger, balance, ai, admin)
│   │   ├── components/         # Navbar, Sidebar, ProofModal, QuickEntry, Reversal, Adjustment
│   │   ├── context/            # AuthContext, ThemeContext (Dark/Light)
│   │   └── pages/              # Dashboard, Counter POS, Ledger, Statement, Reconcile, AI
│   └── dist/                   # Production build bundles (ready to serve)
│
├── server/                     # Modular Node.js / Express Backend
│   ├── src/
│   │   ├── db/                 # Mongo connection, auto-replica set & withTransaction helper
│   │   ├── models/             # User, Business, Account, Category, Transaction, Audit, Reconcile
│   │   ├── modules/
│   │   │   ├── auth/           # Engine E1: Identity & Access
│   │   │   ├── ledger/         # Engine E2: Ledger Core & Rules R-01..R-16
│   │   │   ├── balance/        # Engine E3: Derivation, Statement ($setWindowFields), Reconcile
│   │   │   ├── ai/             # Google Gemini AI financial diagnosis
│   │   │   └── admin/          # Platform administration & audit viewer
│   │   └── server.js           # Express app & static client server
│   └── tests/                  # Automated test suites (Jest/Supertest)
│
├── PROJECT_ANALYSIS.md         # Academic analysis & stakeholder map
├── SYSTEM_ARCHITECTURE.md      # Gate 2 architectural design
├── IMPLEMENTATION_ROADMAP.md   # Execution roadmap & milestones
├── FEATURE_BREAKDOWN.md        # Comprehensive requirements matrix
└── DEVELOPMENT_PROGRESS.md     # Development tracker
```
