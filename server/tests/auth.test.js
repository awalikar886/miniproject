import request from 'supertest';
import mongoose from 'mongoose';
import { initTestDb } from './testDb.js';
import app from '../src/server.js';
import User from '../src/models/user.model.js';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'local-business-ledger-dev-secret-key-3.8';

beforeAll(async () => {
  await initTestDb();
}, 60000);

afterAll(async () => {
  // Runner complete
});

describe('Identity & Access Engine (E1)', () => {
  test('AC-01: Duplicate email is refused with 409 and proper error message', async () => {
    // 1. Register first account
    const regRes = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Merchant One',
        email: 'merchant1@kletech.ac.in',
        password: 'Password@123',
        businessName: 'First Mart',
      });
    expect(regRes.status).toBe(201);
    expect(regRes.body.token).toBeDefined();

    // 2. Attempt registering again with same email
    const dupRes = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Imposter',
        email: 'merchant1@kletech.ac.in',
        password: 'Password@123',
        businessName: 'Second Mart',
      });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.code).toBe('EMAIL_IN_USE');
  });

  test('AC-02: Valid credentials issue token; invalid credentials refused with 401', async () => {
    // Valid login
    const validRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'merchant1@kletech.ac.in',
        password: 'Password@123',
      });
    expect(validRes.status).toBe(200);
    expect(validRes.body.token).toBeDefined();

    // Wrong password
    const badRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'merchant1@kletech.ac.in',
        password: 'WrongPassword!',
      });
    expect(badRes.status).toBe(401);
    expect(badRes.body.code).toBe('INVALID_CREDENTIALS');
  });

  test('AC-03: Staff user cannot call owner-only endpoint (add staff returns 403)', async () => {
    // Register owner
    const ownerRes = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Owner Super',
        email: 'ownersuper@kletech.ac.in',
        password: 'Password@123',
        businessName: 'Super Mart',
      });
    const ownerToken = ownerRes.body.token;

    // Owner creates staff
    const staffRes = await request(app)
      .post('/api/auth/staff')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: 'Cashier Joe',
        email: 'joe@supermart.com',
        password: 'Password@123',
      });
    expect(staffRes.status).toBe(201);

    // Login as staff
    const staffLoginRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'joe@supermart.com',
        password: 'Password@123',
      });
    const staffToken = staffLoginRes.body.token;

    // Staff attempts to create another staff member
    const illegalStaffAdd = await request(app)
      .post('/api/auth/staff')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        name: 'Intruder',
        email: 'intruder@supermart.com',
        password: 'Password@123',
      });
    expect(illegalStaffAdd.status).toBe(403);
    expect(illegalStaffAdd.body.code).toBe('FORBIDDEN');
  });
});
