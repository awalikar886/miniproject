# Project Setup & Run Instructions

**Project:** E-Commerce Website for Local Businesses Using MERN — Ledger & Money Systems  
**Institution:** KLE Technological University · Department of BCA  
**Team:** Akash Walikar (01FE24BCA141), Pothishwar (01FE24BCA147), Furkhan (01FE24BCA144), Pranav K (01FE24BCA173)

---

## 1. Prerequisites

- **Node.js** v18 or higher (with **npm** v9+)
- **MongoDB** (choose one):
  - **MongoDB Atlas** (recommended — enables Replica Set transactions automatically)
  - **Local MongoDB** (`mongod` running on `127.0.0.1:27017`)
  - **Zero-config in-memory fallback** (leave `MONGODB_URI=` blank to auto-start `MongoMemoryServer`)

---

## 2. Environment Configuration (`server/.env`)

Create or edit **`server/.env`** (based on `.env.example`):

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/ledger_db?retryWrites=true&w=majority
JWT_SECRET=<your-strong-secret-key>
```

### Important Notes
- Never commit `server/.env` to Git (`.env` is already excluded in `.gitignore`).
- If your MongoDB Atlas password contains special characters, URL-encode them (e.g. `@` → `%40`, `#` → `%23`, `$` → `%24`, `/` → `%2F`).
- In **MongoDB Atlas → Security → Network Access**, allowlist your IP address (or `0.0.0.0/0` for development/cloud hosting).
- No `.env` file is needed in `client/` — the frontend calls relative `/api/*` paths.

---

## 3. Install Dependencies

Run from the project root (`E:\Mini project`):

```powershell
# Backend dependencies
cd server
npm install

# Frontend dependencies
cd ..\client
npm install
```

---

## 4. Run the Project Locally

### Option A: Single-Port Mode (Production Build Served by Backend)
Use this when `client/dist` is already built (recommended for demos):

```powershell
cd server
npm start
```

Open: **`http://localhost:5000`**

To rebuild the frontend after making UI changes:

```powershell
cd client
npm run build
```

### Option B: Development Mode (Hot Reload)
Run backend and frontend in two separate terminals:

**Terminal 1 — Backend (port 5000):**
```powershell
cd server
npm run dev
```

**Terminal 2 — Frontend (port 3000, proxies `/api` to port 5000):**
```powershell
cd client
npm run dev
```

Open: **`http://localhost:3000`**

---

## 5. Pre-Seeded Demo Accounts

Demo data is seeded automatically when the database starts empty:

| Name | Role | Email | Password |
| :--- | :--- | :--- | :--- |
| **Akash Walikar** | `OWNER` | `akash@store.com` | `Password@123` |
| **Pothishwar** | `STAFF` | `pothishwar@store.com` | `Password@123` |
| **Furkhan** | `OWNER` | `furkhan@boutique.com` | `Password@123` |
| **KLE Evaluator** | `ADMIN` | `admin@kletech.ac.in` | `Password@123` |

---

## 6. Key Verification Checks

After starting the server, verify these endpoints:

- **Health Check:** `http://localhost:5000/health` → `{ "status": "HEALTHY", ... }`
- **API Metadata:** `http://localhost:5000/api` → `{ "status": "OPERATIONAL", ... }`
- **Startup Log Confirmation:**
  - `[DB] Connected successfully to MongoDB at ...`
  - `[DB] Replica Set transaction support: ENABLED (Transactions active)` *(expected with MongoDB Atlas)*
  - `Listening on: http://localhost:5000`

### Main Workflows to Test
1. **Dashboard & Proof Drill-Down:** Click **"Prove Balance"** on any account to trace every transaction contributing to its derived balance.
2. **Counter Entry:** Record rapid retail sales/expenses (`F1` Sale, `F2` Expense, `Ctrl+Enter` Submit).
3. **Immutable Ledger & Reversals:** Direct `PUT`/`DELETE` edits are blocked (`HTTP 405`). Corrections must use linked **Reverse Entry** or **Adjustment** actions.
4. **Cash Reconciliation:** Compare counted drawer cash against the derived ledger balance and log variance records.
5. **Reports & CSV Export:** Open `/reports` to view period summaries and download RFC-4180 CSV statements.

---

## 7. Run Automated Tests

```powershell
cd server
npm test
```

Runs the Jest + Supertest suite covering auth, ledger immutability/rules, derived balances, and statements.

---

## 8. GitHub & Cloud Deployment (Railway + Vercel)

### Push Code to GitHub
```powershell
git push -u origin main
```
*(Git Credential Manager will open a browser window for GitHub sign-in if not already authenticated.)*

### Backend on Railway
1. Open the Railway project (`ledger-money-system`) and connect your GitHub repo (`awalikar886/miniproject`).
2. Confirm these **Variables** on the `backend` service:
   - `NODE_ENV=production`
   - `MONGODB_URI` — either `${{MongoDB.MONGO_URL}}` (Railway MongoDB) or your MongoDB Atlas URI
   - `JWT_SECRET` — strong random secret string
3. Railway uses `railway.json` / `server/railway.json` with health check `/health`.

### Frontend on Vercel
1. Open the Vercel project (`ledger-money-system`) and connect `awalikar886/miniproject`.
2. Settings:
   - **Root Directory:** `client`
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. `client/vercel.json` automatically rewrites `/api/*` requests to your Railway backend URL.

---

## 9. Troubleshooting

| Problem | Fix |
| :--- | :--- |
| **MongoDB Atlas connection timeout / auth failed** | Double-check password encoding in `server/.env` and allowlist your IP in Atlas **Network Access**. |
| **`EADDRINUSE` on port 5000** | Stop the existing Node process using port 5000, or change `PORT` in `server/.env`. |
| **Changes in `client/src` don't show on port 5000** | Run `cd client; npm run build` or develop on `http://localhost:3000` with `npm run dev`. |
