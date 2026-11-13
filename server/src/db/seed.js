import bcrypt from 'bcryptjs';
import User from '../models/user.model.js';
import Business from '../models/business.model.js';
import Account from '../models/account.model.js';
import Category from '../models/category.model.js';
import Transaction from '../models/transaction.model.js';
import AuditEvent from '../models/auditEvent.model.js';
import Reconciliation from '../models/reconciliation.model.js';
import { withTransaction } from './withTransaction.js';

export async function seedDemoData() {
  const userCount = await User.countDocuments();
  if (userCount > 0) {
    console.log('[Seed] Database already seeded. Skipping initial seed.');
    return;
  }

  console.log('[Seed] Seeding academic evaluation demo data for KLE Technological University...');

  const passwordHash = await bcrypt.hash('Password@123', 10);

  // 1. Create Platform Admin
  const adminUser = await User.create({
    name: 'Academic Platform Admin',
    email: 'admin@kletech.ac.in',
    passwordHash,
    role: 'ADMIN',
    status: 'ACTIVE',
  });

  // 2. Create Business 1: Akash's Provision Store
  const owner1 = await User.create({
    name: 'Akash Walikar',
    email: 'akash@store.com',
    passwordHash,
    role: 'OWNER',
    status: 'ACTIVE',
  });

  const business1 = await Business.create({
    name: 'KLE Heritage Provision & General Mart',
    ownerId: owner1._id,
    currency: 'INR',
    category: 'Grocery & FMCG Retail',
    phone: '+91 98765 43210',
    address: 'Near KLE Tech Campus, Vidyanagar, Hubballi, Karnataka',
  });

  owner1.businessId = business1._id;
  await owner1.save();

  const staff1 = await User.create({
    name: 'Pothishwar (Cashier)',
    email: 'pothishwar@store.com',
    passwordHash,
    role: 'STAFF',
    businessId: business1._id,
    status: 'ACTIVE',
  });

  // Business 1 Accounts
  const b1Cash = await Account.create({
    businessId: business1._id,
    name: 'Cash Register (Counter 1)',
    kind: 'CASH',
    isDefault: true,
  });

  const b1Bank = await Account.create({
    businessId: business1._id,
    name: 'HDFC Current Account',
    kind: 'BANK',
  });

  const b1Upi = await Account.create({
    businessId: business1._id,
    name: 'Merchant QR (GooglePay/PhonePe)',
    kind: 'WALLET',
  });

  // Business 1 Categories
  const catSales = await Category.create({ businessId: business1._id, name: 'Daily Groceries Sale', flow: 'INCOME' });
  const catWholesale = await Category.create({ businessId: business1._id, name: 'Bulk Wholesale Sale', flow: 'INCOME' });
  const catPurchases = await Category.create({ businessId: business1._id, name: 'FMCG Stock Purchase', flow: 'EXPENSE' });
  const catRent = await Category.create({ businessId: business1._id, name: 'Store Rent & Electricity', flow: 'EXPENSE' });
  const catSalary = await Category.create({ businessId: business1._id, name: 'Cashier Wages', flow: 'EXPENSE' });

  // 3. Create Business 2: Furkhan's Electronics
  const owner2 = await User.create({
    name: 'Furkhan',
    email: 'furkhan@boutique.com',
    passwordHash,
    role: 'OWNER',
    status: 'ACTIVE',
  });

  const business2 = await Business.create({
    name: 'Hubballi Tech & Electronics Boutique',
    ownerId: owner2._id,
    currency: 'INR',
    category: 'Consumer Electronics & Gadgets',
    phone: '+91 98888 12345',
    address: 'Station Road, Hubballi, Karnataka',
  });

  owner2.businessId = business2._id;
  await owner2.save();

  const staff2 = await User.create({
    name: 'Pranav K (Sales Rep)',
    email: 'pranav@boutique.com',
    passwordHash,
    role: 'STAFF',
    businessId: business2._id,
    status: 'ACTIVE',
  });

  const b2Cash = await Account.create({
    businessId: business2._id,
    name: 'Shop Cash Drawer',
    kind: 'CASH',
    isDefault: true,
  });

  const b2Bank = await Account.create({
    businessId: business2._id,
    name: 'ICICI Tech Account',
    kind: 'BANK',
  });

  const b2CatSales = await Category.create({ businessId: business2._id, name: 'Gadget Sales', flow: 'INCOME' });

  // 4. Seed Seed Transactions for Business 1
  const today = new Date();
  const daysAgo = (d) => {
    const dt = new Date(today);
    dt.setDate(dt.getDate() - d);
    return dt;
  };

  // Opening balance: ₹50,000 in HDFC, ₹10,000 in Cash
  await Transaction.create([
    {
      businessId: business1._id,
      accountId: b1Bank._id,
      type: 'OPENING',
      direction: 'IN',
      amountMinor: 5000000,
      occurredOn: daysAgo(10),
      description: 'Opening Capital in HDFC Current',
      reference: 'INIT-BANK',
      createdBy: owner1._id,
    },
    {
      businessId: business1._id,
      accountId: b1Cash._id,
      type: 'OPENING',
      direction: 'IN',
      amountMinor: 1000000,
      occurredOn: daysAgo(10),
      description: 'Opening Float in Counter Cash Drawer',
      reference: 'INIT-CASH',
      createdBy: owner1._id,
    },
  ]);

  // Daily Sales & Expenses
  const sale1 = await Transaction.create({
    businessId: business1._id,
    accountId: b1Cash._id,
    categoryId: catSales._id,
    type: 'SALE',
    direction: 'IN',
    amountMinor: 450000, // ₹4,500.00
    occurredOn: daysAgo(5),
    description: 'Counter Cash Sales - Daily Provisions',
    reference: 'INV-2026-001',
    partyName: 'Walk-in Retail Customers',
    createdBy: staff1._id,
  });

  const sale2 = await Transaction.create({
    businessId: business1._id,
    accountId: b1Upi._id,
    categoryId: catSales._id,
    type: 'SALE',
    direction: 'IN',
    amountMinor: 780000, // ₹7,800.00
    occurredOn: daysAgo(4),
    description: 'UPI QR Payment for Grains and Spices',
    reference: 'UPI-TXN-98442',
    partyName: 'Suresh Kumar',
    createdBy: staff1._id,
  });

  const expense1 = await Transaction.create({
    businessId: business1._id,
    accountId: b1Bank._id,
    categoryId: catPurchases._id,
    type: 'EXPENSE',
    direction: 'OUT',
    amountMinor: 1500000, // ₹15,000.00
    occurredOn: daysAgo(3),
    description: 'Wholesale Rice & Wheat Sack Restock',
    reference: 'CHQ-449102',
    partyName: 'APMC Grain Distributors',
    createdBy: owner1._id,
  });

  // Refund scenario (Gate 0 & Gate 1 main use case)
  // Sale of ₹500, customer returns 1 item of ₹200
  const saleForRefund = await Transaction.create({
    businessId: business1._id,
    accountId: b1Cash._id,
    categoryId: catSales._id,
    type: 'SALE',
    direction: 'IN',
    amountMinor: 50000, // ₹500.00
    occurredOn: daysAgo(2),
    description: 'Grocery Sale - 2 Cooking Oil Cans',
    reference: 'BILL-8821',
    partyName: 'Ramesh Patil',
    createdBy: staff1._id,
  });

  await Transaction.create({
    businessId: business1._id,
    accountId: b1Cash._id,
    type: 'REFUND',
    direction: 'OUT',
    amountMinor: 20000, // ₹200.00
    occurredOn: daysAgo(1),
    description: 'Customer Refund: 1 damaged oil tin returned',
    reference: 'REF-BILL-8821',
    reversesEntryId: saleForRefund._id,
    partyName: 'Ramesh Patil',
    createdBy: staff1._id,
  });

  // Transfer scenario (Interface I3)
  // Transfer ₹5,000 from Counter Cash to HDFC Bank deposit
  const transferGroupId = new Transaction()._id;
  await Transaction.create([
    {
      businessId: business1._id,
      accountId: b1Cash._id,
      type: 'TRANSFER',
      direction: 'OUT',
      amountMinor: 500000, // ₹5,000.00
      occurredOn: daysAgo(1),
      description: 'Daily Cash deposit to HDFC Bank',
      reference: 'DEP-HDFC-01',
      transferGroupId,
      createdBy: owner1._id,
    },
    {
      businessId: business1._id,
      accountId: b1Bank._id,
      type: 'TRANSFER',
      direction: 'IN',
      amountMinor: 500000,
      occurredOn: daysAgo(1),
      description: 'Daily Cash deposit from Counter',
      reference: 'DEP-HDFC-01',
      transferGroupId,
      createdBy: owner1._id,
    },
  ]);

  // Customer Credit Due (Settlement = PENDING)
  await Transaction.create({
    businessId: business1._id,
    accountId: b1Cash._id,
    categoryId: catSales._id,
    type: 'SALE',
    direction: 'IN',
    amountMinor: 250000, // ₹2,500.00
    occurredOn: daysAgo(2),
    settlement: 'PENDING',
    description: 'Monthly Kirana Credit Tab',
    reference: 'CREDIT-TAB-04',
    partyName: 'Prof. Desai (KLE Tech Staff)',
    partyPhone: '98450 11223',
    createdBy: staff1._id,
  });

  // Seed sample reconciliation for Business 1
  await Reconciliation.create({
    businessId: business1._id,
    accountId: b1Cash._id,
    asOf: daysAgo(1),
    expectedMinor: 950000,
    countedMinor: 950000,
    differenceMinor: 0,
    status: 'MATCHED',
    notes: 'End of day counter cash verified to the paisa.',
    createdBy: owner1._id,
  });

  console.log('[Seed] Demo data successfully initialized:');
  console.log(' - Admin User: admin@kletech.ac.in (Pass: Password@123)');
  console.log(' - Owner 1 (Grocery): akash@store.com (Pass: Password@123)');
  console.log(' - Staff 1: pothishwar@store.com (Pass: Password@123)');
  console.log(' - Owner 2 (Electronics): furkhan@boutique.com (Pass: Password@123)');
}
