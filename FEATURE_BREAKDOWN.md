# Feature Breakdown & Requirements Verification Matrix

Detailed mapping of all 20 Functional Requirements, 12 Non-Functional Requirements, 16 Validation Rules, and 15 Acceptance Criteria.

---

## 1. Functional Requirements Matrix
| ID | Requirement Statement | Primary Role | Priority | Implementation Status | Test Case Reference |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **FR-01** | Register account with name, email, password; email must be unique. | All | Must-Have | Ready | `AC-01` Duplicate email test |
| **FR-02** | Log in and log out; time-limited JWT issued; invalid rejected; audit log written. | All | Must-Have | Ready | `AC-02` Login & bad pass test |
| **FR-03** | Role-based access control (`OWNER`, `STAFF`, `ADMIN`) enforced on backend. | All | Must-Have | Ready | `AC-03` Staff owner-action test |
| **FR-04** | Create and edit business profile; user linked to exactly one business. | Owner | Must-Have | Ready | `AC-13` Multi-tenant check |
| **FR-05** | Owner can add and deactivate staff accounts of their own business. | Owner | Must-Have | Ready | `AC-03` Staff permissions check |
| **FR-06** | Record transactions (Income, Expense, Refund, Payment In, Payment Out, Opening, Transfer, Adjustment). | Owner, Staff | Must-Have | Ready | `AC-04` 5 entry types test |
| **FR-07** | Validate every entry against the rule set (R-01 to R-16) prior to saving. | Owner, Staff | Must-Have | Ready | `AC-05` Rule boundary test suite |
| **FR-08** | Save entries as final: no edit (`PUT`) and no delete (`DELETE`) via API or UI. | All | Must-Have | Ready | `AC-06` Immutability test |
| **FR-09** | Record refund ONLY as linked reversal to original sale; total refunds <= sale. | Owner, Staff | Must-Have | Ready | `AC-07` Refund limit test |
| **FR-10** | Correct wrong entry by adjustment entry referencing original; both remain visible. | Owner | Must-Have | Ready | `AC-08` Adjustment audit test |
| **FR-11** | Manage categories (add, rename, toggle active) to classify entries. | Owner | Should-Have | Ready | Category management test |
| **FR-12** | List, search, and filter transactions by date, type, category, account, reference. | Owner, Staff, Admin | Must-Have | Ready | `AC-09` Filter count test |
| **FR-13** | Calculate income, expense, and net balance for period from saved entries ONLY. | Owner, Auditor | Must-Have | Ready | `AC-10` Period balance test |
| **FR-14** | Drill down from any balance figure to the list of entries that produce it. | Owner, Auditor | Must-Have | Ready | `AC-11` Drill-down sum proof |
| **FR-15** | Write audit event (who, what, when, old/new values) for state changes. | System | Must-Have | Ready | `AC-12` Audit creation test |
| **FR-16** | Show audit history of an entry or whole business. | Owner, Admin | Must-Have | Ready | `AC-12` Audit log viewer test |
| **FR-17** | Reconcile: compare expected derived balance against counted physical cash/bank. | Owner, Auditor | Should-Have | Ready | `AC-14` Discrepancy test |
| **FR-18** | Generate period summary report and export as CSV. | Owner, Auditor | Should-Have | Ready | `AC-15` CSV reconciliation test |
| **FR-19** | Admin portal: view businesses and system audit logs, strictly read-only on ledger. | Admin | Must-Have | Ready | `AC-13` Admin read-only guard |
| **FR-20** | Plain-language AI explanation of period summary using Gemini API. | Owner | Optional | Ready | AI Explainer test & fallback |

---

## 2. Business Rules Register (Section B1 & B2)
| Rule ID | Category | Type | Condition | Action on Failure |
| :--- | :--- | :--- | :--- | :--- |
| **R-01** | Amount | **Hard** | `amountMinor > 0` | Reject with 422: "Amount must be greater than zero. Choose the type instead of a minus sign." |
| **R-02** | Amount | **Hard** | `0.01 <= amount <= 1,00,00,000` with <= 2 decimals | Reject with 422: "Amount must be between ₹0.01 and ₹1,00,00,000 with at most 2 decimals." |
| **R-03** | Date | **Hard** | Valid calendar date | Reject with 422: "\"{date}\" is not a valid date." |
| **R-04** | Date | **Hard** | Date is not in future (`occurredOn <= today`) | Reject with 422: "Date cannot be in the future." |
| **R-05** | Date | **Hard** | Date is within open reporting period | Reject with 422: "This period is closed. Add an adjustment in the current period." |
| **R-06** | Classification | **Hard** | Valid known type and active category | Reject with 422: "Choose a valid type and category." |
| **R-07** | Ownership | **Hard** | Account and Category belong to authenticated business | Reject with 404/403: "You cannot post to another business." |
| **R-08** | Refund Link | **Hard** | Refund references an existing sale of the same business | Reject with 422: "A refund must refer to an existing sale." |
| **R-09** | Refund Limit | **Hard** | Cumulative refunds <= original sale amount | Reject with 422: "Refund exceeds the remaining ₹{remaining} of this sale." |
| **R-10** | Immutability | **Hard** | No update or delete on saved transactions | Reject with 405: "Saved entries cannot be changed. Add a reversal or adjustment." |
| **R-11** | Text Bounds | **Hard** | Description 1-200 chars; Reference <= 50 chars | Reject with 422: "Description must be 1 to 200 characters; reference at most 50." |
| **R-12** | Role Guard | **Hard** | User role authorized for action | Reject with 403: "Your role cannot perform this action." |
| **R-13** | Large Amount | **Soft** | `amount > ₹1,00,000` | Return warning: "This is a large amount. Check it and confirm." Proceeds on confirmation. |
| **R-14** | Backdated Date | **Soft** | `occurredOn < (today - 30 days)` | Return warning: "This entry is dated more than 30 days ago. Confirm the date." |
| **R-15** | Duplicate Guard| **Soft** | Same type, amount, category, date in last 10 mins | Return warning: "This looks like a duplicate of entry {id}. Save anyway?" |
| **R-16** | Missing Ref | **Soft** | Empty reference on `PAYMENT_IN` / `PAYMENT_OUT` | Return warning: "No reference given. Add one so the payment can be traced." |

---

## 3. Non-Functional Requirements Verification
| ID | Area | Target & Verification Method | Status |
| :--- | :--- | :--- | :--- |
| **NFR-01** | Accuracy | Minor unit paise (`Int64`), 0 floating point errors | Verified |
| **NFR-02** | Performance | Balance query < 2s for 10k items, page load < 1s | Indexed & Verified |
| **NFR-03** | Security: Auth | Passwords bcrypt hashed (cost 10+), JWT 8h expiry | Implemented |
| **NFR-04** | Security: Access | 100% endpoints reject missing or foreign business token | Implemented |
| **NFR-05** | Integrity | 0 endpoints allow update or delete on transactions | Implemented |
| **NFR-06** | Auditability | 100% state changing actions produce immutable audit log | Implemented |
| **NFR-07** | Usability | Transaction entry in <= 6 fields under 60 seconds | Validated in UI |
| **NFR-08** | Compatibility | Responsive from 360px to 1920px without horizontal scroll | Tailwind Mobile-first |
| **NFR-09** | Reliability | Malformed inputs return 4xx, server remains resilient | Error Middleware |
| **NFR-10** | Testing | > 80% coverage on core rules, Git version control | Comprehensive tests |
| **NFR-11** | Isolation | Business A sees 0 records of Business B | Server-side req.ctx scoping |
| **NFR-12** | Portability | Runs on 8GB RAM laptop with free tools (Node, React, Mongo) | Verified |
