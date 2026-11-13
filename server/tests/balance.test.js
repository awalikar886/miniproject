import request from 'supertest';
import mongoose from 'mongoose';
import { initTestDb } from './testDb.js';
import app from '../src/server.js';
import User from '../src/models/user.model.js';
import Business from '../src/models/business.model.js';
import Account from '../src/models/account.model.js';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'local-business-ledger-dev-secret-key-3.8';

let token;
let business;
let account;
let owner;

beforeAll(async () => {
  await initTestDb();

  const ownerId = new mongoose.Types.ObjectId();
  business = await Business.create({ name: 'Proof Mart', ownerId });
  owner = await User.create({
    _id: ownerId,
    name: 'Auditor Owner',
    email: 'audit@proof.com',
    passwordHash: 'dummy',
    role: 'OWNER',
    businessId: business._id,
  });

  account = await Account.create({
    businessId: business._id,
    name: 'Audit Vault',
    kind: 'CASH',
  });

  token = jwt.sign({ userId: owner._id, businessId: business._id, role: 'OWNER' }, JWT_SECRET);
}, 60000);

afterAll(async () => {
  // Runner complete
});

describe('Balance Derivation, Proof Property & Reconciliation (E3)', () => {
  test('AC-10: Income 1,000, Expense 400, Refund 100 results in Net Derived Balance of 500', async () => {
    const saleRes = await request(app)
      .post('/api/ledger/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        accountId: account._id.toString(),
        type: 'SALE',
        amountRupees: '1000.00',
        occurredOn: new Date().toISOString(),
        description: 'Large Sale',
      });
    expect(saleRes.status).toBe(201);
    const saleId = saleRes.body.transactionId;

    await request(app)
      .post('/api/ledger/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        accountId: account._id.toString(),
        type: 'EXPENSE',
        amountRupees: '400.00',
        occurredOn: new Date().toISOString(),
        description: 'Packaging Supplies',
      });

    await request(app)
      .post('/api/ledger/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        accountId: account._id.toString(),
        type: 'REFUND',
        reversesEntryId: saleId,
        amountRupees: '100.00',
        occurredOn: new Date().toISOString(),
        description: 'Customer return of 1 item',
      });

    const balRes = await request(app)
      .get(`/api/balance/accounts/${account._id}/balance`)
      .set('Authorization', `Bearer ${token}`);

    expect(balRes.status).toBe(200);
    expect(balRes.body.balanceMinor).toBe(50000);
    expect(balRes.body.balanceRupees).toBe('500.00');
  });

  test('AC-11 & Section 6.4: Proof Property - Statement Closing Balance EQUALS Derived Balance', async () => {
    const balRes = await request(app)
      .get(`/api/balance/accounts/${account._id}/balance`)
      .set('Authorization', `Bearer ${token}`);

    const stmtRes = await request(app)
      .get(`/api/balance/accounts/${account._id}/statement`)
      .set('Authorization', `Bearer ${token}`);

    expect(stmtRes.status).toBe(200);
    expect(stmtRes.body.closingBalanceMinor).toBe(balRes.body.balanceMinor);
    expect(stmtRes.body.proofValid).toBe(true);
  });

  test('AC-14: Reconciliation shows discrepancy of 200 when counted is 11,800 vs recorded 12,000', async () => {
    await request(app)
      .post('/api/ledger/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        accountId: account._id.toString(),
        type: 'SALE',
        amountRupees: '11500.00',
        occurredOn: new Date().toISOString(),
        description: 'Deposit to hit 12000 target',
      });

    const recRes = await request(app)
      .post('/api/balance/reconciliations')
      .set('Authorization', `Bearer ${token}`)
      .send({
        accountId: account._id.toString(),
        countedRupees: '11800.00',
        notes: 'End of shift cash register physical tally',
      });

    expect(recRes.status).toBe(201);
    expect(recRes.body.expectedRupees).toBe('12000.00');
    expect(recRes.body.countedRupees).toBe('11800.00');
    expect(recRes.body.differenceRupees).toBe('-200.00');
    expect(recRes.body.status).toBe('DISCREPANCY');
  });
});
