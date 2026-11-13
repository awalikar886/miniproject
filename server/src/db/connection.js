import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

let mongoMemoryServer = null;
let isReplicaSet = false;

export async function connectDB() {
  let uri = process.env.MONGODB_URI;

  if (!uri) {
    console.log('[DB] No MONGODB_URI provided in environment. Initializing MongoMemoryServer for zero-config local persistence...');
    try {
      mongoMemoryServer = await MongoMemoryServer.create({
        instance: { dbName: 'ledger_db' },
      });
      uri = mongoMemoryServer.getUri();
      console.log(`[DB] Embedded MongoMemoryServer active at: ${uri}`);
    } catch (err) {
      console.warn('[DB] Failed to start MongoMemoryServer, falling back to local MongoDB URI:', err.message);
      uri = 'mongodb://127.0.0.1:27017/ledger_db';
    }
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`[DB] Connected successfully to MongoDB at ${mongoose.connection.host}:${mongoose.connection.port}`);

    // Detect if the connected cluster supports transactions (Replica Set)
    try {
      const adminDb = mongoose.connection.db.admin();
      const status = await adminDb.command({ replSetGetStatus: 1 }).catch(() => null);
      isReplicaSet = !!status && status.ok === 1;
    } catch {
      isReplicaSet = false;
    }
    console.log(`[DB] Replica Set transaction support: ${isReplicaSet ? 'ENABLED (Transactions active)' : 'DISABLED (Standalone mode)'}`);

    return mongoose.connection;
  } catch (err) {
    console.error('[DB] Connection error:', err.message);
    throw err;
  }
}

export function hasReplicaSet() {
  return isReplicaSet;
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (mongoMemoryServer) {
    await mongoMemoryServer.stop();
  }
}
