import mongoose from 'mongoose';
import { hasReplicaSet } from './connection.js';

/**
 * Shared transaction boundary helper conforming to Gate 2 Section 7.
 * Executes operations inside an atomic MongoDB multi-document session transaction.
 * Automatically retries on transient transaction errors up to 3 times.
 * If running on a standalone Mongo without replica set support, safely falls back
 * to non-transactional execution.
 *
 * @param {Function} callback - async (session) => result
 * @returns {Promise<any>}
 */
export async function withTransaction(callback) {
  const supportsReplica = hasReplicaSet();

  if (!supportsReplica) {
    // Standalone fallback: execute without session
    return await callback(null);
  }

  const maxRetries = 3;
  let attempt = 0;

  while (attempt < maxRetries) {
    attempt++;
    const session = await mongoose.startSession();

    try {
      session.startTransaction({
        readConcern: { level: 'snapshot' },
        writeConcern: { w: 'majority' },
      });

      const result = await callback(session);

      await session.commitTransaction();
      return result;
    } catch (error) {
      if (session.inTransaction()) {
        try {
          await session.abortTransaction();
        } catch (abortErr) {
          console.warn('[withTransaction] Error aborting transaction:', abortErr.message);
        }
      }

      const isTransient =
        error.errorLabels &&
        (error.errorLabels.includes('TransientTransactionError') ||
          error.errorLabels.includes('UnknownTransactionCommitResult'));

      if (isTransient && attempt < maxRetries) {
        console.warn(`[withTransaction] Transient error encountered on attempt ${attempt}. Retrying... (${error.message})`);
        continue;
      }

      // Propagate error with proper 503 retryable indicator if transient exhausted
      if (isTransient) {
        const retryErr = new Error('Database transaction aborted due to transient conflict. Please retry.');
        retryErr.status = 503;
        retryErr.code = 'RETRYABLE';
        throw retryErr;
      }

      throw error;
    } finally {
      await session.endSession();
    }
  }
}

export default withTransaction;
