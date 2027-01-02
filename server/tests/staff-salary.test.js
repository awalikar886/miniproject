import request from 'supertest';
import { initTestDb } from './testDb.js';
import app from '../src/server.js';

beforeAll(async () => {
  await initTestDb();
}, 60000);

describe('Staff Salary Payroll & Ledger Integration', () => {
  let ownerAToken;
  let ownerAAccountId;
  let ownerBToken;
  let staffId;
  let staffToken;
  let firstSalaryTxnId;

  test('SS-01: Owner can create staff with designation & monthly salary, and update it', async () => {
    const regA = await request(app).post('/api/auth/register').send({
      name: 'Store A Owner',
      email: 'storea.salary@test.com',
      password: 'Password@123',
      businessName: 'Store A Mart',
    });
    expect(regA.status).toBe(201);
    ownerAToken = regA.body.token;
    ownerAAccountId = regA.body.accounts[0]._id;

    const regB = await request(app).post('/api/auth/register').send({
      name: 'Store B Owner',
      email: 'storeb.salary@test.com',
      password: 'Password@123',
      businessName: 'Store B Mart',
    });
    expect(regB.status).toBe(201);
    ownerBToken = regB.body.token;

    const createRes = await request(app)
      .post('/api/auth/staff')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        name: 'Ramesh Cashier',
        email: 'ramesh@storea.com',
        password: 'Password@123',
        designation: 'Senior Cashier',
        monthlySalaryRupees: 15000,
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.staff.designation).toBe('Senior Cashier');
    expect(createRes.body.staff.monthlySalaryMinor).toBe(1500000);
    staffId = createRes.body.staff.id;

    const loginStaff = await request(app).post('/api/auth/login').send({
      email: 'ramesh@storea.com',
      password: 'Password@123',
    });
    expect(loginStaff.status).toBe(200);
    staffToken = loginStaff.body.token;

    const updateRes = await request(app)
      .patch(`/api/auth/staff/${staffId}/salary`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        designation: 'Store Manager',
        monthlySalaryRupees: 18000,
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.staff.designation).toBe('Store Manager');
    expect(updateRes.body.staff.monthlySalaryMinor).toBe(1800000);
  });

  test('SS-02: Paying salary is strictly blocked when balance insufficient (R-17 hard rule), then succeeds once funded', async () => {
    const blockRes = await request(app)
      .post(`/api/auth/staff/${staffId}/pay-salary`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        accountId: ownerAAccountId,
        amountRupees: 10000,
        salaryMonth: '2026-12',
        occurredOn: '2026-12-20',
        paymentMethod: 'CASH',
        notes: 'First installment',
        confirmedSoftRules: ['R-17'],
      });
    expect(blockRes.status).toBe(422);
    expect(blockRes.body.code).toBe('VALIDATION_ERROR');
    expect(blockRes.body.hardErrors.some((e) => e.rule === 'R-17')).toBe(true);

    // Fund account with Opening Balance of ₹25,000
    const openRes = await request(app)
      .post('/api/ledger/transactions')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        accountId: ownerAAccountId,
        type: 'OPENING',
        amountRupees: 25000,
        occurredOn: '2026-12-20',
        description: 'Opening cash float for payroll',
      });
    expect(openRes.status).toBe(201);

    const payRes = await request(app)
      .post(`/api/auth/staff/${staffId}/pay-salary`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        accountId: ownerAAccountId,
        amountRupees: 10000,
        salaryMonth: '2026-12',
        occurredOn: '2026-12-20',
        paymentMethod: 'CASH',
        notes: 'First installment',
      });

    expect(payRes.status).toBe(201);
    expect(payRes.body.transaction.type).toBe('EXPENSE');
    expect(payRes.body.transaction.direction).toBe('OUT');
    expect(payRes.body.transaction.amountMinor).toBe(1000000);
    firstSalaryTxnId = payRes.body.transactionId;

    const listRes = await request(app)
      .get('/api/auth/staff?month=2026-12')
      .set('Authorization', `Bearer ${ownerAToken}`);

    expect(listRes.status).toBe(200);
    const staffRow = listRes.body.staff.find((s) => s._id === staffId);
    expect(staffRow.paidThisMonthMinor).toBe(1000000);
    expect(staffRow.remainingThisMonthMinor).toBe(800000);
    expect(listRes.body.summary.totalMonthlyPayrollMinor).toBe(1800000);
    expect(listRes.body.summary.totalPaidThisMonthMinor).toBe(1000000);
    expect(listRes.body.summary.totalRemainingMinor).toBe(800000);

    const balanceRes = await request(app)
      .get('/api/balance/summary')
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect(balanceRes.status).toBe(200);
    expect(balanceRes.body.totals.totalCashAndBankMinor).toBe(1500000);
    expect(balanceRes.body.totals.periodExpenseMinor).toBe(1000000);
  });

  test('SS-03: Reversing a salary entry in the ledger excludes it from paid totals and history', async () => {
    const revRes = await request(app)
      .post(`/api/ledger/transactions/${firstSalaryTxnId}/reverse`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ reason: 'Entered wrong installment amount' });

    expect(revRes.status).toBe(201);

    const historyRes = await request(app)
      .get(`/api/auth/staff/${staffId}/salary-history`)
      .set('Authorization', `Bearer ${ownerAToken}`);

    expect(historyRes.status).toBe(200);
    expect(historyRes.body.payments.length).toBe(1);
    expect(historyRes.body.payments[0].isReversed).toBe(true);
    expect(historyRes.body.totalPaidMinor).toBe(0);

    const listRes = await request(app)
      .get('/api/auth/staff?month=2026-12')
      .set('Authorization', `Bearer ${ownerAToken}`);
    const staffRow = listRes.body.staff.find((s) => s._id === staffId);
    expect(staffRow.paidThisMonthMinor).toBe(0);
    expect(staffRow.remainingThisMonthMinor).toBe(1800000);
  });

  test('SS-04: Security - Staff cannot pay salary (403) and other store owner cannot access staff (404)', async () => {
    const staffAttempt = await request(app)
      .post(`/api/auth/staff/${staffId}/pay-salary`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ accountId: ownerAAccountId, amountRupees: 5000 });
    expect(staffAttempt.status).toBe(403);

    const otherOwnerView = await request(app)
      .get(`/api/auth/staff/${staffId}/salary-history`)
      .set('Authorization', `Bearer ${ownerBToken}`);
    expect(otherOwnerView.status).toBe(404);

    const otherOwnerEdit = await request(app)
      .patch(`/api/auth/staff/${staffId}/salary`)
      .set('Authorization', `Bearer ${ownerBToken}`)
      .send({ monthlySalaryRupees: 100 });
    expect(otherOwnerEdit.status).toBe(404);

    const otherOwnerPay = await request(app)
      .post(`/api/auth/staff/${staffId}/pay-salary`)
      .set('Authorization', `Bearer ${ownerBToken}`)
      .send({ accountId: ownerAAccountId, amountRupees: 5000 });
    expect(otherOwnerPay.status).toBe(404);
  });
});
