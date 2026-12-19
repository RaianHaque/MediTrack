import { jest } from '@jest/globals';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../app.js';
import User from '../models/User.js';
import Patient from '../models/Patient.js';
import Counter from '../models/Counter.js';
import Admission from '../models/Admission.js';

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

describe('Patients CRUD & Search', () => {
  let adminToken;
  let staffToken;
  let doctorToken;
  let patient1Id;

  beforeAll(async () => {
    await mongoose.connect(getTestUri());
    await Promise.all([
      Admission.deleteMany({}),
      Patient.deleteMany({}),
      Counter.deleteMany({}),
      User.deleteMany({}),
    ]);
    await Promise.all([User.init(), Patient.init(), Counter.init(), Admission.init()]);

    await User.create([
      { name: 'Admin User', email: 'admin@pat.test', password: 'Password123', role: 'admin' },
      { name: 'Staff User', email: 'staff@pat.test', password: 'Password123', role: 'staff' },
      { name: 'Doctor User', email: 'doc@pat.test', password: 'Password123', role: 'doctor', specialization: 'General' },
    ]);

    adminToken = (await request(app).post('/api/auth/login').send({ email: 'admin@pat.test', password: 'Password123' })).body.data.token;
    staffToken = (await request(app).post('/api/auth/login').send({ email: 'staff@pat.test', password: 'Password123' })).body.data.token;
    doctorToken = (await request(app).post('/api/auth/login').send({ email: 'doc@pat.test', password: 'Password123' })).body.data.token;
  });

  afterAll(async () => {
    await mongoose.disconnect();
  });

  test('Creates patients with sequential auto-generated patientId', async () => {
    const res1 = await request(app)
      .post('/api/patients')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        name: 'John Doe',
        dob: '1992-05-10',
        gender: 'male',
        phone: '01700000001',
        bloodGroup: 'A+',
      });

    const res2 = await request(app)
      .post('/api/patients')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        name: 'Jane Smith',
        dob: '1994-09-20',
        gender: 'female',
        phone: '01700000002',
        bloodGroup: 'O+',
      });

    expect(res1.status).toBe(201);
    expect(res1.body.data.patientId).toBe('P-000001');
    expect(res2.status).toBe(201);
    expect(res2.body.data.patientId).toBe('P-000002');
    patient1Id = res1.body.data._id;
  });

  test('Doctor cannot create patients (403)', async () => {
    const res = await request(app)
      .post('/api/patients')
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({
        name: 'Blocked Patient',
        dob: '1990-01-01',
        gender: 'other',
        phone: '01700000099',
      });

    expect(res.status).toBe(403);
  });

  test('Rejects invalid ObjectId with 400', async () => {
    const res = await request(app)
      .get('/api/patients/not-an-object-id')
      .set('Authorization', `Bearer ${staffToken}`);

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('Search, bloodGroup and gender filters work', async () => {
    const bySearch = await request(app)
      .get('/api/patients?search=P-000002')
      .set('Authorization', `Bearer ${doctorToken}`);
    expect(bySearch.status).toBe(200);
    expect(bySearch.body.data.total).toBe(1);
    expect(bySearch.body.data.items[0].name).toBe('Jane Smith');

    const byBlood = await request(app)
      .get('/api/patients?bloodGroup=A%2B&gender=male')
      .set('Authorization', `Bearer ${doctorToken}`);
    expect(byBlood.status).toBe(200);
    expect(byBlood.body.data.total).toBe(1);
  });

  test('Updates a patient', async () => {
    const res = await request(app)
      .put(`/api/patients/${patient1Id}`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ address: 'Updated Address 123' });

    expect(res.status).toBe(200);
    expect(res.body.data.address).toBe('Updated Address 123');
  });

  test('Staff cannot delete patients (403); admin soft-deletes and hides patient', async () => {
    const denied = await request(app)
      .delete(`/api/patients/${patient1Id}`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(denied.status).toBe(403);

    const del = await request(app)
      .delete(`/api/patients/${patient1Id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(del.status).toBe(200);

    const list = await request(app)
      .get('/api/patients')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(list.body.data.total).toBe(1);

    const getDeleted = await request(app)
      .get(`/api/patients/${patient1Id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(getDeleted.status).toBe(404);
  });
});
