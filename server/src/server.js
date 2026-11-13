import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { connectDB } from './db/connection.js';
import { seedDemoData } from './db/seed.js';

import authRoutes from './modules/auth/auth.routes.js';
import ledgerRoutes from './modules/ledger/ledger.routes.js';
import balanceRoutes from './modules/balance/balance.routes.js';
import aiRoutes from './modules/ai/ai.routes.js';
import adminRoutes from './modules/admin/admin.routes.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Security & Parsing Middleware
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Request logging in development
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    if (process.env.NODE_ENV !== 'test') {
      console.log(`[HTTP] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${duration}ms)`);
    }
  });
  next();
});

// Root API Info & Health Check
app.get('/api', (req, res) => {
  res.json({
    project: 'E-Commerce Website for Local Businesses Using MERN — Ledger and Money Systems',
    institution: 'KLE Technological University, Dept of BCA',
    team: ['Akash Walikar (01FE24BCA141)', 'Pothishwar (01FE24BCA147)', 'Furkhan (01FE24BCA144)', 'Pranav K (01FE24BCA173)'],
    motto: 'Where did this balance come from, and can you prove it?',
    status: 'OPERATIONAL',
    timestamp: new Date().toISOString(),
  });
});

app.get('/health', (req, res) => {
  res.json({ status: 'HEALTHY', uptime: process.uptime() });
});

// Mount Engine Routes
app.use('/api/auth', authRoutes);
app.use('/api/ledger', ledgerRoutes);
app.use('/api/balance', balanceRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/admin', adminRoutes);

// Production Static Serving of Client if built
import path from 'path';
import { fileURLToPath } from 'url';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const clientDistPath = path.resolve(__dirname, '../../client/dist');

app.use(express.static(clientDistPath));

app.get('*', (req, res, next) => {
  if (req.originalUrl.startsWith('/api/')) {
    return next();
  }
  res.sendFile(path.join(clientDistPath, 'index.html'), (err) => {
    if (err) {
      // If client not built, fall through to 404
      next();
    }
  });
});

// Centralized 404 Handler for unhandled API routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    code: 'ROUTE_NOT_FOUND',
    error: `Endpoint ${req.method} ${req.originalUrl} does not exist.`,
  });
});

// Global Error Handler (NFR-09: Reliability - never crashes the server)
app.use((err, req, res, next) => {
  console.error('[UNHANDLED_ERROR]', err);
  const status = err.status || 500;
  res.status(status).json({
    success: false,
    code: err.code || 'INTERNAL_SERVER_ERROR',
    error: err.message || 'An unexpected error occurred.',
  });
});

// Server bootstrap
let serverInstance = null;

export async function startServer(port = PORT) {
  try {
    await connectDB();
    await seedDemoData();

    serverInstance = app.listen(port, () => {
      console.log(`\n======================================================`);
      console.log(` Ledger & Money Systems Backend Engine Active`);
      console.log(` KLE Technological University · BCA Project`);
      console.log(` Listening on: http://localhost:${port}`);
      console.log(` Central Question: "Where did this balance come from, and can you prove it?"`);
      console.log(`======================================================\n`);
    });

    return serverInstance;
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

// Auto-start if invoked directly
if (process.argv[1] && process.argv[1].endsWith('server.js')) {
  startServer();
}

export default app;
