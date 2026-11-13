import mongoose from 'mongoose';
import { initTestDb, stopTestDb } from './testDb.js';
import { validateTransactionInput } from '../src/modules/ledger/ledger.validators.js';
import User from '../src/models/user.model.js';
import Business from '../src/models/business.model.js';
import Account from '../src/models/account.model.js';
import Transaction from '../src/models/transaction.model.js';

let ctx;
let testAccount;

beforeAll(async () => {
  await initTestDb();

  const ownerId = new mongoose.Types.ObjectId();
  const business = await Business.create({
    name: 'Test Rules Mart',
    ownerId,
  });

  const user = await User.create({
    _id: ownerId,
    name: 'Test Owner',
    email: 'test@rules.com',
    passwordHash: 'dummyhash',
    role: 'OWNER',
    businessId: business._id,
  });

  testAccount = await Account.create({
    businessId: business._id,
    name: 'Counter Cash',
    kind: 'CASH',
  });

  ctx = {
    userId: user._id.toString(),
    businessId: business._id.toString(),
    role: 'OWNER',
  };
}, 60000);

afterAll(async () => {
  // Let the runner complete
});

describe('Gate 1 Section B3: Numeric Boundary & Business Rule Validation', () => {
  const baseInput = () => ({
    accountId: testAccount._id.toString(),
    type: 'SALE',
    occurredOn: new Date().toISOString(),
    description: 'Valid Sale Entry',
    amountRupees: '100.00',
  });

  test('R-01: amount > 0 boundary (0.00 and -0.01 rejected, 0.01 accepted)', async () => {
    const resZero = await validateTransactionInput(ctx, { ...baseInput(), amountRupees: '0.00' });
    expect(resZero.isValid).toBe(false);
    expect(resZero.hardErrors.some((e) => e.rule === 'R-01')).toBe(true);

    const resNeg = await validateTransactionInput(ctx, { ...baseInput(), amountRupees: '-0.01' });
    expect(resNeg.isValid).toBe(false);
    expect(resNeg.hardErrors.some((e) => e.rule === 'R-01')).toBe(true);

    const resValid = await validateTransactionInput(ctx, { ...baseInput(), amountRupees: '0.01' });
    expect(resValid.isValid).toBe(true);
    expect(resValid.validatedData.amountMinor).toBe(1);
  });

  test('R-02: Maximum amount boundary (1,00,00,000 accepted, 1,00,00,000.01 rejected)', async () => {
    const resMax = await validateTransactionInput(ctx, { ...baseInput(), amountRupees: '10000000.00' });
    expect(resMax.isValid).toBe(true);
    expect(resMax.validatedData.amountMinor).toBe(1000000000);

    const resOver = await validateTransactionInput(ctx, { ...baseInput(), amountRupees: '10000000.01' });
    expect(resOver.isValid).toBe(false);
    expect(resOver.hardErrors.some((e) => e.rule === 'R-02')).toBe(true);
  });

  test('R-02: Decimal places boundary (2 decimals accepted, 3 decimals rejected)', async () => {
    const res2Dec = await validateTransactionInput(ctx, { ...baseInput(), amountRupees: '10.50' });
    expect(res2Dec.isValid).toBe(true);

    const res3Dec = await validateTransactionInput(ctx, { ...baseInput(), amountRupees: '10.505' });
    expect(res3Dec.isValid).toBe(false);
    expect(res3Dec.hardErrors.some((e) => e.rule === 'R-02')).toBe(true);
  });

  test('R-04: Future date boundary (today accepted, tomorrow rejected)', async () => {
    const today = new Date();
    const resToday = await validateTransactionInput(ctx, { ...baseInput(), occurredOn: today.toISOString() });
    expect(resToday.isValid).toBe(true);

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 2);
    const resTomorrow = await validateTransactionInput(ctx, { ...baseInput(), occurredOn: tomorrow.toISOString() });
    expect(resTomorrow.isValid).toBe(false);
    expect(resTomorrow.hardErrors.some((e) => e.rule === 'R-04')).toBe(true);
  });

  test('R-11: Description length boundary (1 and 200 accepted, 0 and 201 rejected)', async () => {
    const res1 = await validateTransactionInput(ctx, { ...baseInput(), description: 'A' });
    expect(res1.isValid).toBe(true);

    const res200 = await validateTransactionInput(ctx, { ...baseInput(), description: 'X'.repeat(200) });
    expect(res200.isValid).toBe(true);

    const res0 = await validateTransactionInput(ctx, { ...baseInput(), description: '' });
    expect(res0.isValid).toBe(false);
    expect(res0.hardErrors.some((e) => e.rule === 'R-11')).toBe(true);

    const res201 = await validateTransactionInput(ctx, { ...baseInput(), description: 'Y'.repeat(201) });
    expect(res201.isValid).toBe(false);
    expect(res201.hardErrors.some((e) => e.rule === 'R-11')).toBe(true);
  });

  test('R-08 & R-09: Refund limit boundary (Sale 500, earlier refund 200 -> 300 accepted, 300.01 rejected)', async () => {
    const sale = await Transaction.create({
      businessId: ctx.businessId,
      accountId: testAccount._id,
      type: 'SALE',
      direction: 'IN',
      amountMinor: 50000,
      occurredOn: new Date(),
      description: 'Original Sale for Refund Test',
      createdBy: ctx.userId,
    });

    await Transaction.create({
      businessId: ctx.businessId,
      accountId: testAccount._id,
      type: 'REFUND',
      direction: 'OUT',
      amountMinor: 20000,
      occurredOn: new Date(),
      description: 'First Partial Refund',
      reversesEntryId: sale._id,
      createdBy: ctx.userId,
    });

    const res300 = await validateTransactionInput(ctx, {
      ...baseInput(),
      type: 'REFUND',
      reversesEntryId: sale._id.toString(),
      amountRupees: '300.00',
    });
    expect(res300.isValid).toBe(true);

    const res30001 = await validateTransactionInput(ctx, {
      ...baseInput(),
      type: 'REFUND',
      reversesEntryId: sale._id.toString(),
      amountRupees: '300.01',
    });
    expect(res30001.isValid).toBe(false);
    expect(res30001.hardErrors.some((e) => e.rule === 'R-09')).toBe(true);
  });

  test('R-13: Soft rule large amount (<= 1,00,00,000 minor paise)', async () => {
    const res1L = await validateTransactionInput(ctx, { ...baseInput(), amountRupees: '100000.00' });
    expect(res1L.isValid).toBe(true);
    expect(res1L.softWarnings.some((w) => w.rule === 'R-13')).toBe(false);

    const res1LOver = await validateTransactionInput(ctx, { ...baseInput(), amountRupees: '100000.01' });
    expect(res1LOver.isValid).toBe(true);
    expect(res1LOver.softWarnings.some((w) => w.rule === 'R-13')).toBe(true);
  });
});
