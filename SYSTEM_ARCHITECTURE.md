# System Architecture: Ledger and Money Systems for Local Businesses

Conforming strictly to **Gate 2 Architecture & Interface Design** for KLE Technological University BCA Department.

---

## 1. Architectural Philosophy & Guiding Principles
1. **Balances are Derived, Never Stored:** No database field stores an editable balance. All account balances and period totals are derived on-the-fly via high-performance MongoDB aggregation pipelines.
2. **Immutability of Financial History:** Transactions are strictly append-only. No `PUT` or `DELETE` endpoints exist for posted transactions. Corrections are recorded as linked reversals or adjustment entries.
3. **Paise Precision (`amountMinor`):** All financial values are stored as 64-bit integers in minor units (paise). ₹1.00 is stored as `100`. Floating-point arithmetic errors are structurally impossible.
4. **Synchronous Audit Logging:** Every financial write and security-sensitive action commits an audit log entry in the exact same database transaction boundary.
5. **Backend Authority & Data Isolation:** Tenancy is established from cryptographic JWT claims (`userId`, `businessId`, `role`). Request bodies cannot override `businessId`.

---

## 2. Three-Engine Architecture

```
                    +------------------------------------+
                    |        React + Vite Frontend       |
                    | (Tailwind CSS, Lucide, Framer Mot) |
                    +-----------------+------------------+
                                      | HTTPS / REST
                                      v
                    +------------------------------------+
                    |       Express.js REST Gateway      |
                    +-----------------+------------------+
                                      |
         +----------------------------+----------------------------+
         |                            |                            |
         v                            v                            v
+------------------+         +------------------+         +------------------+
|    Engine E1     |         |    Engine E2     |         |    Engine E3     |
| Identity & Access|         |  Ledger Engine   |         | Balance, Reports |
|                  |         |                  |         |  & Reconciliation|
+------------------+         +------------------+         +------------------+
| * Auth & JWT     |         | * Post Txn       |         | * Derived Balances|
| * Tenancy Guards |         | * Transfers      |         | * Proof Stmts    |
| * Staff Mgmt     |         | * Reversals      |         | * Reconciliation |
| * Role Control   |         | * Rule Checks    |         | * Gemini AI Expl |
+------------------+         +------------------+         +------------------+
         |                            |                            |
         +----------------------------+----------------------------+
                                      |
                                      v
                    +------------------------------------+
                    |        withTransaction Helper      |
                    |   (Session / Multi-doc Atomicity)  |
                    +-----------------+------------------+
                                      |
                                      v
                    +------------------------------------+
                    |          MongoDB Database          |
                    | (Users, Businesses, Accounts,      |
                    |  Categories, Transactions, Audit)  |
                    +------------------------------------+
```

### Engine Responsibilities and Boundaries
| Engine | Responsibilities | Data Owned (Writes) | Data Read | Forbidden Operations |
| :--- | :--- | :--- | :--- | :--- |
| **E1: Identity & Access** | Authentication, password hashing (bcrypt), JWT generation, RBAC checks, tenant context binding (`req.ctx`) | `users`, `businesses` | `users`, `businesses` | Never writes or mutates transactions, accounts, or balances. |
| **E2: Ledger Engine** | Rule validation (R-01 to R-16), single & double-entry transfers, reversal handling, idempotency enforcement | `transactions`, `audit_events`, `accounts`, `categories` | `users` (IDs only), `accounts`, `categories` | Never computes or stores cached balances; never updates/deletes a posted transaction. |
| **E3: Balance, Reconciliation & Report** | Aggregation pipelines, period balance derivation, drill-down statement generation, cash/bank reconciliation, Gemini AI analysis | `reconciliations` | `transactions`, `accounts`, `categories`, `audit_events` | Strictly read-only over financial transactions. Cannot modify ledger state. |

---

## 3. Data Model & Database Schemas

### 3.1 Collections & Key Constraints
- **users:** `_id`, `name`, `email` (unique, lowercase), `passwordHash`, `role` (`OWNER`, `STAFF`, `ADMIN`), `businessId` (FK -> businesses, null for admin), `status` (`ACTIVE`, `SUSPENDED`), `createdAt`.
- **businesses:** `_id`, `name`, `ownerId` (FK -> users), `currency` (default `INR`), `phone`, `address`, `createdAt`.
- **accounts:** `_id`, `businessId` (FK), `name`, `kind` (`CASH`, `BANK`, `WALLET`), `createdAt`. Unique compound index on `{ businessId: 1, name: 1 }`.
- **categories:** `_id`, `businessId` (FK), `name`, `flow` (`INCOME`, `EXPENSE`, `NEUTRAL`), `isActive`, `createdAt`. Unique compound index on `{ businessId: 1, name: 1 }`.
- **transactions:** `_id`, `businessId` (FK), `accountId` (FK), `categoryId` (FK, optional), `type` (`OPENING`, `SALE`, `EXPENSE`, `REFUND`, `PAYMENT_IN`, `PAYMENT_OUT`, `TRANSFER`, `ADJUSTMENT`, `REVERSAL`), `direction` (`IN`, `OUT`), `amountMinor` (Int64, > 0), `occurredOn` (Date), `settlement` (`SETTLED`, `PENDING`), `description` (1-200 chars), `reference` (optional, <= 50 chars), `paymentMethod` (Cash, UPI, Card, NetBanking), `transferGroupId` (ObjectId, connects transfer legs), `reversesEntryId` (ObjectId, sparse unique FK), `idempotencyKey` (string, partial unique index), `createdBy` (FK -> users), `createdAt`.
- **audit_events:** `_id`, `businessId`, `actorId` (FK -> users), `action` (`POSTED`, `REVERSED`, `TRANSFERRED`, `RECONCILED`, `LOGIN_SUCCESS`, `LOGIN_FAILED`, `STAFF_CREATED`, `STAFF_STATUS_CHANGED`), `entityType`, `entityId`, `before` (snapshot object), `after` (snapshot object), `notes`, `at` (server timestamp).
- **reconciliations:** `_id`, `businessId`, `accountId`, `asOf` (Date), `expectedMinor` (Int64, derived dynamically by E3), `countedMinor` (Int64, physical count entered by user), `differenceMinor` (`countedMinor - expectedMinor`), `status` (`MATCHED`, `DISCREPANCY`, `ADJUSTED`), `notes`, `createdBy`, `createdAt`.

---

## 4. Aggregation Pipelines & Mathematical Proof

### 4.1 Balance Derivation Query (I5)
$$\text{Balance}(\text{account}, \text{asOf}) = \sum_{\text{direction}=\text{IN}} \text{amountMinor} - \sum_{\text{direction}=\text{OUT}} \text{amountMinor}$$
Over all entries where `settlement = "SETTLED"` and `occurredOn <= asOf`.
Executed via MongoDB Aggregation:
```javascript
[
  { $match: { businessId, accountId, settlement: "SETTLED", occurredOn: { $lte: asOf } } },
  { $group: {
      _id: "$accountId",
      totalInMinor: { $sum: { $cond: [{ $eq: ["$direction", "IN"] }, "$amountMinor", 0] } },
      totalOutMinor: { $sum: { $cond: [{ $eq: ["$direction", "OUT"] }, "$amountMinor", 0] } },
      entryCount: { $sum: 1 }
  }},
  { $project: {
      _id: 0,
      totalInMinor: 1, totalOutMinor: 1, entryCount: 1,
      balanceMinor: { $subtract: ["$totalInMinor", "$totalOutMinor"] }
  }}
]
```

### 4.2 Statement & Running Balance Query (I6)
Computes exact running balance using MongoDB `$setWindowFields`:
```javascript
[
  { $match: { businessId, accountId, settlement: "SETTLED", occurredOn: { $lte: toDate } } },
  { $sort: { occurredOn: 1, _id: 1 } },
  { $setWindowFields: {
      sortBy: { occurredOn: 1, _id: 1 },
      output: {
        runningBalanceMinor: {
          $sum: { $cond: [{ $eq: ["$direction", "IN"] }, "$amountMinor", { $multiply: ["$amountMinor", -1] }] },
          window: { documents: ["unbounded", "current"] }
        }
      }
  }},
  { $match: { occurredOn: { $gte: fromDate } } },
  { $skip: (page - 1) * pageSize },
  { $limit: pageSize }
]
```

### 4.3 Proof Property ("Can you prove it?")
For any account and date:
$$\text{closingBalanceMinor}_{\text{statement}} \equiv \text{balanceMinor}_{\text{balance query}}$$
This equality guarantees that every displayed rupee is backed by an auditable, dated transaction.

---

## 5. Transaction Boundary (`withTransaction.js`)
MongoDB multi-document session transactions guarantee atomic writes:
- **Transaction Posting:** Both `transactions` insert and `audit_events` insert succeed or fail atomically.
- **Transfer Posting:** Source account `OUT` transaction, destination account `IN` transaction, and transfer `audit_event` succeed or fail together.
- **Reversal Posting:** `REVERSAL` transaction and reversal `audit_event` succeed or fail together, with the sparse unique index guaranteeing no duplicate reversal.
- **Auto-fallback:** Gracefully supports both Replica Sets (Atlas/local) and standalone configurations for seamless portability.
