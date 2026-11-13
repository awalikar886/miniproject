import request from 'supertest';
import mongoose from 'mongoose';
import { initTestDb } from './testDb.js';
import app from '../src/server.js';
import User from '../src/models/user.model.js';
import Business from '../src/models/business.model.js';
import Account from '../src/models/account.model.js';
import Transaction from '../src/models/transaction.model.js';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'local-business-ledger-dev-secret-key-3.8';

let tokenBizA;
let tokenBizB;
let bizA, bizB;
let accA, accB;
let ownerA, ownerB;

beforeAll(async () => {
  await initTestDb();

  // Setup Business A
  const ownerAId = new mongoose.Types.ObjectId();
  bizA = await Business.create({ name: 'Business Alpha', ownerId: ownerAId });
  ownerA = await User.create({
    _id: ownerAId,
    name: 'Owner Alpha',
    email: 'alpha@test.com',
    passwordHash: 'hash',
    role: 'OWNER',
    businessId: bizA._id,
  });
  accA = await Account.create({ businessId: bizA._id, name: 'Cash Alpha', kind: 'CASH' });
  tokenBizA = jwt.sign({ userId: ownerA._id, businessId: bizA._id, role: 'OWNER' }, JWT_SECRET);

  // Setup Business B
  const ownerBId = new mongoose.Types.ObjectId();
  bizB = await Business.create({ name: 'Business Beta', ownerId: ownerBId });
  ownerB = await User.create({
    _id: ownerBId,
    name: 'Owner Beta',
    email: 'beta@test.com',
    passwordHash: 'hash',
    role: 'OWNER',
    businessId: bizB._id,
  });
  accB = await Account.create({ businessId: bizB._id, name: 'Cash Beta', kind: 'CASH' });
  tokenBizB = jwt.sign({ userId: ownerB._id, businessId: bizB._id, role: 'OWNER' }, JWT_SECRET);
}, 60000);

afterAll(async () => {
  // Runner complete
});

describe('Ledger Engine Endpoints & Security (E2)', () => {
  test('AC-06 & NFR-05: Immutability - PUT and DELETE on transactions return 405 Method Not Allowed', async () => {
    const fakeId = new mongoose.Types.ObjectId();

    const putRes = await request(app)
      .put(`/api/ledger/transactions/${fakeId}`)
      .set('Authorization', `Bearer ${tokenBizA}`)
      .send({ amountRupees: '200.00' });
    expect(putRes.status).toBe(405);
    expect(putRes.body.code).toBe('IMMUTABLE_RECORD');

    const delRes = await request(app)
      .delete(`/api/ledger/transactions/${fakeId}`)
      .set('Authorization', `Bearer ${tokenBizA}`);
    expect(delRes.status).toBe(405);
    expect(delRes.body.code).toBe('IMMUTABLE_RECORD');
  });

  test('AC-13 & NFR-11: Data Isolation - User of Business A cannot post transaction to Account of Business B', async () => {
    const crossPost = await request(app)
      .post('/api/ledger/transactions')
      .set('Authorization', `Bearer ${tokenBizA}`)
      .send({
        accountId: accB._id.toString(),
        type: 'SALE',
        amountRupees: '500.00',
        occurredOn: new Date().toISOString(),
        description: 'Cross-tenant illegal post',
      });

    expect(crossPost.status).toBe(422);
    expect(crossPost.body.hardErrors.some((e) => e.rule === 'R-07')).toBe(true);
  });

  test('AC-08: Correction of wrong entry (450 to 540) leaves original and adjustment entry', async () => {
    const postRes = await request(app)
      .post('/api/ledger/transactions')
      .set('Authorization', `Bearer ${tokenBizA}`)
      .send({
        accountId: accA._id.toString(),
        type: 'SALE',
        amountRupees: '450.00',
        occurredOn: new Date().toISOString(),
        description: 'Original retail bill with typo',
      });
    expect(postRes.status).toBe(201);
    const originalId = postRes.body.transactionId;

    const adjRes = await request(app)
      .post(`/api/ledger/transactions/${originalId}/adjust`)
      .set('Authorization', `Bearer ${tokenBizA}`)
      .send({
        correctedRupees: '540.00',
        reason: 'Fixed typographical error in counter bill',
      });

    expect(adjRes.status).toBe(201);
    expect(adjRes.body.deltaRupees).toBe('90.00');

    const origDoc = await Transaction.findById(originalId);
    expect(origDoc.amountMinor).toBe(45000);
  });
});
