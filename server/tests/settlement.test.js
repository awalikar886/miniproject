import request from 'supertest';
import { initTestDb } from './testDb.js';
import app from '../src/server.js';

beforeAll(async () => {
  await initTestDb();
}, 60000);

describe('Pending Amount Settlement (Immutable Linked Payments)', () => {
  let ownerAToken;
  let ownerAAccountId;
  let ownerBToken;
  let pendingSaleId;
  let finalSettlementTxnId;

  test('ST-01: Partial settlement reduces Customer Dues and updates Cash & Bank immediately', async () => {
    const regA = await request(app).post('/api/auth/register').send({
      name: 'Store A Owner',
      email: 'storea.settle@test.com',
      password: 'Password@123',
      businessName: 'Settle Mart A',
    });
    ownerAToken = regA.body.token;
    ownerAAccountId = regA.body.accounts[0]._id;

    const regB = await request(app).post('/api/auth/register').send({
      name: 'Store B Owner',
      email: 'storeb.settle@test.com',
      password: 'Password@123',
      businessName: 'Settle Mart B',
    });
    ownerBToken = regB.body.token;

    const saleRes = await request(app)
      .post('/api/ledger/transactions')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        accountId: ownerAAccountId,
        type: 'SALE',
        direction: 'IN',
        amountRupees: '1000.00',
        occurredOn: new Date().toISOString().split('T')[0],
        settlement: 'PENDING',
        description: 'Credit bill for Ravi',
        partyName: 'Ravi',
      });
    expect(saleRes.status).toBe(201);
    pendingSaleId = saleRes.body.transactionId;

    const beforeSum = await request(app)
      .get('/api/balance/summary')
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect(beforeSum.body.totals.customerDuesMinor).toBe(100000);
    expect(beforeSum.body.totals.totalCashAndBankMinor).toBe(0);

    // Partial settlement of ₹400
    const partRes = await request(app)
      .post(`/api/ledger/transactions/${pendingSaleId}/settle`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        accountId: ownerAAccountId,
        amountRupees: '400.00',
        paymentMethod: 'CASH',
      });
    expect(partRes.status).toBe(201);
    expect(partRes.body.settlementType).toBe('PAYMENT_IN');
    expect(partRes.body.remainingAfterMinor).toBe(60000);
    expect(partRes.body.fullySettled).toBe(false);

    const midSum = await request(app)
      .get('/api/balance/summary')
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect(midSum.body.totals.customerDuesMinor).toBe(60000);
    expect(midSum.body.totals.totalCashAndBankMinor).toBe(40000);
  });

  test('ST-02: Over-settlement rejected (422), final settlement clears dues to 0, duplicate rejected (409)', async () => {
    const overRes = await request(app)
      .post(`/api/ledger/transactions/${pendingSaleId}/settle`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ accountId: ownerAAccountId, amountRupees: '700.00' });
    expect(overRes.status).toBe(422);
    expect(overRes.body.code).toBe('EXCEEDS_REMAINING_DUE');

    const finalRes = await request(app)
      .post(`/api/ledger/transactions/${pendingSaleId}/settle`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ accountId: ownerAAccountId, amountRupees: '600.00' });
    expect(finalRes.status).toBe(201);
    expect(finalRes.body.fullySettled).toBe(true);
    finalSettlementTxnId = finalRes.body.transactionId;

    const afterSum = await request(app)
      .get('/api/balance/summary')
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect(afterSum.body.totals.customerDuesMinor).toBe(0);
    expect(afterSum.body.totals.totalCashAndBankMinor).toBe(100000);

    const listRes = await request(app)
      .get('/api/ledger/transactions?settlement=PENDING')
      .set('Authorization', `Bearer ${ownerAToken}`);
    const row = listRes.body.transactions.find((t) => t._id === pendingSaleId);
    expect(row.isFullySettled).toBe(true);
    expect(row.remainingDueMinor).toBe(0);

    const dupRes = await request(app)
      .post(`/api/ledger/transactions/${pendingSaleId}/settle`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ accountId: ownerAAccountId, amountRupees: '10.00' });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.code).toBe('ALREADY_SETTLED');
  });

  test('ST-03: Reversing a settlement restores the due; cross-store settle returns 404', async () => {
    const revRes = await request(app)
      .post(`/api/ledger/transactions/${finalSettlementTxnId}/reverse`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ reason: 'Cheque bounced' });
    expect(revRes.status).toBe(201);

    const restoredSum = await request(app)
      .get('/api/balance/summary')
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect(restoredSum.body.totals.customerDuesMinor).toBe(60000);
    expect(restoredSum.body.totals.totalCashAndBankMinor).toBe(40000);

    const crossRes = await request(app)
      .post(`/api/ledger/transactions/${pendingSaleId}/settle`)
      .set('Authorization', `Bearer ${ownerBToken}`)
      .send({ accountId: ownerAAccountId, amountRupees: '100.00' });
    expect(crossRes.status).toBe(404);
  });
});
