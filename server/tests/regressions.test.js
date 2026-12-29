import request from 'supertest';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { initTestDb } from './testDb.js';
import app from '../src/server.js';
import User from '../src/models/user.model.js';
import Business from '../src/models/business.model.js';

const JWT_SECRET = process.env.JWT_SECRET || 'local-business-ledger-dev-secret-key-3.8';

beforeAll(async () => {
  await initTestDb();
}, 60000);

describe('Regression & Security Abnormality Fixes', () => {
  test('SEC-01: Public /api/auth/register blocks ADMIN self-registration (403)', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Evil Admin',
      email: 'eviladmin@test.com',
      password: 'Password@123',
      role: 'ADMIN',
    });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN');
  });

  test('ADM-01: Admin toggling business status succeeds without AuditEvent enum crash', async () => {
    const admin = await User.create({
      name: 'Test Admin',
      email: 'realadmin@test.com',
      passwordHash: 'dummy',
      role: 'ADMIN',
      status: 'ACTIVE',
    });
    const adminToken = jwt.sign({ userId: admin._id, businessId: null, role: 'ADMIN' }, JWT_SECRET);

    const ownerRes = await request(app).post('/api/auth/register').send({
      name: 'Shop Owner',
      email: 'shopowner-adm@test.com',
      password: 'Password@123',
      businessName: 'Admin Check Store',
    });
    expect(ownerRes.status).toBe(201);
    const bizId = ownerRes.body.business.id;

    const suspendRes = await request(app)
      .patch(`/api/admin/businesses/${bizId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'SUSPENDED' });
    expect(suspendRes.status).toBe(200);
    expect(suspendRes.body.business.status).toBe('SUSPENDED');

    const activateRes = await request(app)
      .patch(`/api/admin/businesses/${bizId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'ACTIVE' });
    expect(activateRes.status).toBe(200);
    expect(activateRes.body.business.status).toBe('ACTIVE');
  });

  test('BAL-01 & R-09: Reversals update period cash flow summary and free reversed refund cap', async () => {
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Flow Owner',
      email: 'flowowner@test.com',
      password: 'Password@123',
      businessName: 'Flow Mart',
    });
    const token = regRes.body.token;
    const accId = regRes.body.accounts[0]._id;
    const today = new Date().toISOString().split('T')[0];

    // 1. Sale ₹1,000
    const saleRes = await request(app)
      .post('/api/ledger/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({ accountId: accId, type: 'SALE', amountRupees: '1000.00', occurredOn: today, description: 'Sale item' });
    expect(saleRes.status).toBe(201);
    const saleId = saleRes.body.transactionId;

    // 2. Expense ₹400
    const expRes = await request(app)
      .post('/api/ledger/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({ accountId: accId, type: 'EXPENSE', amountRupees: '400.00', occurredOn: today, description: 'Rent' });
    expect(expRes.status).toBe(201);

    // 3. Reverse the ₹400 expense -> net cash flow MUST return to ₹1,000!
    const revExpRes = await request(app)
      .post(`/api/ledger/transactions/${expRes.body.transactionId}/reverse`)
      .set('Authorization', `Bearer ${token}`)
      .send({ reason: 'Entered twice by mistake' });
    expect(revExpRes.status).toBe(201);

    const sumRes = await request(app)
      .get('/api/balance/summary')
      .set('Authorization', `Bearer ${token}`);
    expect(sumRes.status).toBe(200);
    expect(sumRes.body.totals.netPeriodCashFlowMinor).toBe(100000);
    expect(sumRes.body.totals.totalCashAndBankMinor).toBe(100000);

    // 4. Refund ₹800, reverse that refund, then refund ₹1,000 -> MUST succeed!
    const ref1 = await request(app)
      .post('/api/ledger/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        accountId: accId,
        type: 'REFUND',
        reversesEntryId: saleId,
        amountRupees: '800.00',
        occurredOn: today,
        description: 'Wrong refund amount',
      });
    expect(ref1.status).toBe(201);

    const revRef = await request(app)
      .post(`/api/ledger/transactions/${ref1.body.transactionId}/reverse`)
      .set('Authorization', `Bearer ${token}`)
      .send({ reason: 'Reversing wrong refund' });
    expect(revRef.status).toBe(201);

    const ref2 = await request(app)
      .post('/api/ledger/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        accountId: accId,
        type: 'REFUND',
        reversesEntryId: saleId,
        amountRupees: '1000.00',
        occurredOn: today,
        description: 'Correct full refund',
      });
    expect(ref2.status).toBe(201);
  });

  test('VAL-01: Invalid amount strings and malformed ObjectIds return 422/404 instead of 500', async () => {
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Val Owner',
      email: 'valowner@test.com',
      password: 'Password@123',
      businessName: 'Val Mart',
    });
    const token = regRes.body.token;
    const accId = regRes.body.accounts[0]._id;
    const today = new Date().toISOString().split('T')[0];

    const badAmt = await request(app)
      .post('/api/ledger/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({ accountId: accId, type: 'SALE', amountRupees: '100abc', occurredOn: today, description: 'Bad num' });
    expect(badAmt.status).toBe(422);

    const badId = await request(app)
      .get('/api/ledger/transactions/not-a-valid-id')
      .set('Authorization', `Bearer ${token}`);
    expect(badId.status).toBe(404);
  });

  test('R-15: Distinguishes same-amount entries by partyName and reference', async () => {
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Dup Owner',
      email: 'dupowner@test.com',
      password: 'Password@123',
      businessName: 'Rice Depot',
    });
    const token = regRes.body.token;
    const accId = regRes.body.accounts[0]._id;
    const today = new Date().toISOString().split('T')[0];

    const s1 = await request(app)
      .post('/api/ledger/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({ accountId: accId, type: 'SALE', amountRupees: '5000.00', occurredOn: today, description: 'rice', partyName: 'Ramesh', reference: 'BILL-1' });
    expect(s1.status).toBe(201);

    // Different customer -> NO R-15 warning
    const s2 = await request(app)
      .post('/api/ledger/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({ accountId: accId, type: 'SALE', amountRupees: '5000.00', occurredOn: today, description: 'rice', partyName: 'Suresh', reference: 'BILL-1' });
    expect(s2.status).toBe(201);

    // Same customer, different reference -> NO R-15 warning
    const s3 = await request(app)
      .post('/api/ledger/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({ accountId: accId, type: 'SALE', amountRupees: '5000.00', occurredOn: today, description: 'rice', partyName: 'Ramesh', reference: 'BILL-2' });
    expect(s3.status).toBe(201);

    // Exact match (case-insensitive) -> triggers R-15 SOFT_WARNING
    const dup = await request(app)
      .post('/api/ledger/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({ accountId: accId, type: 'SALE', amountRupees: '5000.00', occurredOn: today, description: 'RICE', partyName: 'ramesh', reference: 'bill-1' });
    expect(dup.status).toBe(422);
    expect(dup.body.code).toBe('SOFT_WARNING');
    expect(dup.body.softWarnings[0].rule).toBe('R-15');
  });

  test('RCP-01: Auto-generates sequential receipt numbers while preserving R-15 duplicate check', async () => {
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Receipt Owner',
      email: 'rcpowner@test.com',
      password: 'Password@123',
      businessName: 'Receipt Mart',
    });
    const token = regRes.body.token;
    const accId = regRes.body.accounts[0]._id;
    const today = new Date().toISOString().split('T')[0];
    const compact = today.replace(/-/g, '');

    // First blank-ref SALE -> RCP-YYYYMMDD-0001
    const r1 = await request(app)
      .post('/api/ledger/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({ accountId: accId, type: 'SALE', amountRupees: '250.00', occurredOn: today, description: 'Sugar' });
    expect(r1.status).toBe(201);
    expect(r1.body.transaction.reference).toBe(`RCP-${compact}-0001`);

    // Second identical blank-ref SALE within 10 min -> STILL triggers R-15!
    const rDup = await request(app)
      .post('/api/ledger/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({ accountId: accId, type: 'SALE', amountRupees: '250.00', occurredOn: today, description: 'Sugar' });
    expect(rDup.status).toBe(422);
    expect(rDup.body.code).toBe('SOFT_WARNING');
    expect(rDup.body.softWarnings[0].rule).toBe('R-15');

    // Confirm duplicate -> gets RCP-YYYYMMDD-0002
    const r2 = await request(app)
      .post('/api/ledger/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        accountId: accId,
        type: 'SALE',
        amountRupees: '250.00',
        occurredOn: today,
        description: 'Sugar',
        confirmedSoftRules: ['R-15'],
      });
    expect(r2.status).toBe(201);
    expect(r2.body.transaction.reference).toBe(`RCP-${compact}-0002`);

    // Explicit custom reference is preserved untouched
    const r3 = await request(app)
      .post('/api/ledger/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        accountId: accId,
        type: 'SALE',
        amountRupees: '300.00',
        occurredOn: today,
        description: 'Tea',
        reference: 'CUSTOM-99',
      });
    expect(r3.status).toBe(201);
    expect(r3.body.transaction.reference).toBe('CUSTOM-99');

    // REFUND referencing partial receipt suffix (e.g. "YYYYMMDD-0001") resolves cleanly!
    const refByReceipt = await request(app)
      .post('/api/ledger/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        accountId: accId,
        type: 'REFUND',
        reversesEntryId: `${compact}-0001`,
        amountRupees: '100.00',
        occurredOn: today,
        description: 'Partial refund via receipt #',
      });
    expect(refByReceipt.status).toBe(201);
    expect(refByReceipt.body.transaction.reversesEntryId).toBe(r1.body.transactionId);
  });
});
