import { jest } from '@jest/globals';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../app.js';
import User from '../models/User.js';
import Patient from '../models/Patient.js';
import Counter from '../models/Counter.js';
import MedicalRecord from '../models/MedicalRecord.js';
import AuditLog from '../models/AuditLog.js';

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

describe('Medical Records, Authorship & Audit Logging', () => {
  let adminToken;
  let staffToken;
  let doctor1Token;
  let doctor2Token;
  let patientId;
  let recordId;

  beforeAll(async () => {
    await mongoose.connect(getTestUri());
    await Promise.all([
      AuditLog.deleteMany({}),
      MedicalRecord.deleteMany({}),
      Patient.deleteMany({}),
      Counter.deleteMany({}),
      User.deleteMany({}),
    ]);
    await Promise.all([
      User.init(),
      Patient.init(),
      Counter.init(),
      MedicalRecord.init(),
      AuditLog.init(),
    ]);

    await User.create([
      { name: 'Admin', email: 'admin@rec.test', password: 'Password123', role: 'admin' },
      { name: 'Staff', email: 'staff@rec.test', password: 'Password123', role: 'staff' },
      { name: 'Doctor One', email: 'doc1@rec.test', password: 'Password123', role: 'doctor', specialization: 'Cardiology' },
      { name: 'Doctor Two', email: 'doc2@rec.test', password: 'Password123', role: 'doctor', specialization: 'Neurology' },
    ]);

    adminToken = (await request(app).post('/api/auth/login').send({ email: 'admin@rec.test', password: 'Password123' })).body.data.token;
    staffToken = (await request(app).post('/api/auth/login').send({ email: 'staff@rec.test', password: 'Password123' })).body.data.token;
    doctor1Token = (await request(app).post('/api/auth/login').send({ email: 'doc1@rec.test', password: 'Password123' })).body.data.token;
    doctor2Token = (await request(app).post('/api/auth/login').send({ email: 'doc2@rec.test', password: 'Password123' })).body.data.token;

    const patRes = await request(app)
      .post('/api/patients')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        name: 'Record Patient',
        dob: '1988-03-14',
        gender: 'male',
        phone: '01900000001',
      });
    patientId = patRes.body.data._id;
  });

  afterAll(async () => {
    await mongoose.disconnect();
  });

  test('Doctor can create, list, read, and update own medical record', async () => {
    const createRes = await request(app)
      .post(`/api/patients/${patientId}/records`)
      .set('Authorization', `Bearer ${doctor1Token}`)
      .send({
        symptoms: 'Shortness of breath',
        diagnosis: 'Mild asthma',
        vitals: { bp: '118/78', pulse: 82, temp: 36.8, spo2: 98 },
        prescription: [{ medicine: 'Salbutamol', dose: '2 puffs', frequency: 'PRN', days: 14 }],
        notes: 'Use inhaler as needed',
      });
    expect(createRes.status).toBe(201);
    recordId = createRes.body.data._id;

    const listRes = await request(app)
      .get(`/api/patients/${patientId}/records`)
      .set('Authorization', `Bearer ${doctor1Token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.total).toBe(1);

    const getRes = await request(app)
      .get(`/api/records/${recordId}`)
      .set('Authorization', `Bearer ${doctor1Token}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.diagnosis).toBe('Mild asthma');

    const updateRes = await request(app)
      .put(`/api/records/${recordId}`)
      .set('Authorization', `Bearer ${doctor1Token}`)
      .send({ notes: 'Updated follow-up notes' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.notes).toBe('Updated follow-up notes');
  });

  test('Staff receives 403 on medical records endpoints', async () => {
    const r1 = await request(app)
      .get(`/api/patients/${patientId}/records`)
      .set('Authorization', `Bearer ${staffToken}`);
    const r2 = await request(app)
      .get(`/api/records/${recordId}`)
      .set('Authorization', `Bearer ${staffToken}`);
    const r3 = await request(app)
      .post(`/api/patients/${patientId}/records`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ symptoms: 'Fever', diagnosis: 'Flu' });

    expect(r1.status).toBe(403);
    expect(r2.status).toBe(403);
    expect(r3.status).toBe(403);
  });

  test('Another doctor cannot edit record they did not author (403); admin can (200)', async () => {
    const denied = await request(app)
      .put(`/api/records/${recordId}`)
      .set('Authorization', `Bearer ${doctor2Token}`)
      .send({ notes: 'Unauthorized edit' });
    expect(denied.status).toBe(403);

    const allowed = await request(app)
      .put(`/api/records/${recordId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ notes: 'Admin reviewed' });
    expect(allowed.status).toBe(200);
    expect(allowed.body.data.notes).toBe('Admin reviewed');
  });

  test('AuditLog captures CREATE_RECORD, READ_RECORD, UPDATE_RECORD', async () => {
    const actions = await AuditLog.find({ resourceId: recordId }).distinct('action');
    expect(actions).toEqual(expect.arrayContaining(['CREATE_RECORD', 'READ_RECORD', 'UPDATE_RECORD']));
  });
});
