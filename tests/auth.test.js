import { jest } from '@jest/globals';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../app.js';
import User from '../models/User.js';

dotenv.config();
jest.setTimeout(30000);

const getTestUri = () => {
  const testUri = process.env.MONGODB_URI_TEST;
  if (!testUri) {
    throw new Error('MONGODB_URI_TEST must be set to run tests');
  }
  if (testUri === process.env.MONGODB_URI) {
    throw new Error('Refusing to run tests: MONGODB_URI_TEST must not equal MONGODB_URI');
  }
  return testUri;
};

describe('Auth & Role Access', () => {
  let adminToken;
  let staffToken;

  beforeAll(async () => {
    await mongoose.connect(getTestUri());
    await User.deleteMany({});
    await User.init();

    await User.create([
      { name: 'Admin User', email: 'admin@test.com', password: 'Password123', role: 'admin' },
      { name: 'Staff User', email: 'staff@test.com', password: 'Password123', role: 'staff' },
      { name: 'Dr. Test', email: 'doctor@test.com', password: 'Password123', role: 'doctor', specialization: 'Cardiology' },
    ]);
  });

  afterAll(async () => {
    await mongoose.disconnect();
  });

  test('GET / returns health check', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.text).toContain('MediTrack API is running');
  });

  test('POST /api/auth/login succeeds and hides password', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@test.com', password: 'Password123' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user.password).toBeUndefined();
    adminToken = res.body.data.token;
  });

  test('POST /api/auth/login rejects wrong password with 401', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@test.com', password: 'WrongPassword' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.message).toBeTruthy();
  });

  test('GET /api/auth/me requires token (401)', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('GET /api/auth/me returns current user', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.email).toBe('admin@test.com');
    expect(res.body.data.password).toBeUndefined();
  });

  test('POST /api/auth/register allows admin (201)', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'New Nurse',
        email: 'nurse@test.com',
        password: 'Password123',
        role: 'staff',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.role).toBe('staff');
    expect(res.body.data.password).toBeUndefined();
  });

  test('POST /api/auth/register blocks staff with 403', async () => {
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'staff@test.com', password: 'Password123' });
    staffToken = loginRes.body.data.token;

    const res = await request(app)
      .post('/api/auth/register')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        name: 'Blocked User',
        email: 'blocked@test.com',
        password: 'Password123',
        role: 'staff',
      });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  test('GET /api/users?role=doctor filters doctors', async () => {
    const res = await request(app)
      .get('/api/users?role=doctor')
      .set('Authorization', `Bearer ${staffToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].role).toBe('doctor');
    expect(res.body.data.items[0].password).toBeUndefined();
  });
});
