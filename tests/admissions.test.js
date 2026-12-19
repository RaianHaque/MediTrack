import { jest } from '@jest/globals';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../app.js';
import User from '../models/User.js';
import Patient from '../models/Patient.js';
import Counter from '../models/Counter.js';
import Ward from '../models/Ward.js';
import Bed from '../models/Bed.js';
import Admission from '../models/Admission.js';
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

describe('Admissions, Transfers, Discharge & Bed Concurrency', () => {
  let adminToken;
  let staffToken;
  let doctorId;
  let patients = [];
  let bedGeneral;
  let bedCabin;
  let bedIcu;

  beforeAll(async () => {
    await mongoose.connect(getTestUri());
    await Promise.all([
      AuditLog.deleteMany({}),
      Admission.deleteMany({}),
      Bed.deleteMany({}),
      Ward.deleteMany({}),
      Patient.deleteMany({}),
      Counter.deleteMany({}),
      User.deleteMany({}),
    ]);
    await Promise.all([
      User.init(),
      Patient.init(),
      Counter.init(),
      Ward.init(),
      Bed.init(),
      Admission.init(),
      AuditLog.init(),
    ]);

    await User.create({ name: 'Admin', email: 'admin@adm.test', password: 'Password123', role: 'admin' });
    await User.create({ name: 'Staff', email: 'staff@adm.test', password: 'Password123', role: 'staff' });
    const doctor = await User.create({
      name: 'Dr. Heart',
      email: 'doc@adm.test',
      password: 'Password123',
      role: 'doctor',
      specialization: 'Cardiology',
    });
    doctorId = doctor._id.toString();

    adminToken = (await request(app).post('/api/auth/login').send({ email: 'admin@adm.test', password: 'Password123' })).body.data.token;
    staffToken = (await request(app).post('/api/auth/login').send({ email: 'staff@adm.test', password: 'Password123' })).body.data.token;

    const wardG = (await Ward.create({ name: 'General Test Ward', type: 'general' }))._id;
    const wardC = (await Ward.create({ name: 'Cabin Test Ward', type: 'cabin' }))._id;
    const wardI = (await Ward.create({ name: 'ICU Test Ward', type: 'icu' }))._id;

    bedGeneral = await Bed.create({ bedNumber: 'TG-01', ward: wardG, type: 'general', pricePerDay: 1000 });
    bedCabin = await Bed.create({ bedNumber: 'TC-01', ward: wardC, type: 'cabin', pricePerDay: 3500 });
    bedIcu = await Bed.create({ bedNumber: 'TICU-01', ward: wardI, type: 'icu', pricePerDay: 8000 });

    patients = [];
    for (let i = 1; i <= 5; i++) {
      const res = await request(app)
        .post('/api/patients')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          name: `Patient ${i}`,
          dob: '1990-01-01',
          gender: i % 2 === 0 ? 'female' : 'male',
          phone: `0180000000${i}`,
        });
      patients.push(res.body.data);
    }
  });

  afterAll(async () => {
    await mongoose.disconnect();
  });

  test('Full lifecycle: admit -> duplicate 409 -> occupied 409 -> maintenance 409 -> transfer -> discharge -> double discharge 400', async () => {
    const admitRes = await request(app)
      .post('/api/admissions')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        patientId: patients[0]._id,
        bedId: bedGeneral._id.toString(),
        doctorId,
        reason: 'Observation',
      });
    expect(admitRes.status).toBe(201);
    const admissionId = admitRes.body.data._id;

    const dupPatient = await request(app)
      .post('/api/admissions')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        patientId: patients[0]._id,
        bedId: bedCabin._id.toString(),
        doctorId,
        reason: 'Second active admission',
      });
    expect(dupPatient.status).toBe(409);

    const occBed = await request(app)
      .post('/api/admissions')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        patientId: patients[1]._id,
        bedId: bedGeneral._id.toString(),
        doctorId,
        reason: 'Same bed conflict',
      });
    expect(occBed.status).toBe(409);

    const maint = await request(app)
      .patch(`/api/beds/${bedGeneral._id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'maintenance' });
    expect(maint.status).toBe(409);

    const delAdmitted = await request(app)
      .delete(`/api/patients/${patients[0]._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delAdmitted.status).toBe(409);

    const transferRes = await request(app)
      .patch(`/api/admissions/${admissionId}/transfer`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ newBedId: bedCabin._id.toString() });
    expect(transferRes.status).toBe(200);
    expect(transferRes.body.data.bedStays).toHaveLength(2);

    const dischargeRes = await request(app)
      .patch(`/api/admissions/${admissionId}/discharge`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ dischargeSummary: 'Recovered' });
    expect(dischargeRes.status).toBe(200);
    expect(dischargeRes.body.data.days).toBe(2);
    expect(dischargeRes.body.data.totalBill).toBe(4500);

    const doubleDischarge = await request(app)
      .patch(`/api/admissions/${admissionId}/discharge`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ dischargeSummary: 'Again' });
    expect(doubleDischarge.status).toBe(400);

    const auditActions = await AuditLog.find({ resourceId: admissionId }).distinct('action');
    expect(auditActions).toEqual(expect.arrayContaining(['ADMIT', 'TRANSFER', 'DISCHARGE']));
  });

  test('Concurrency: 5 parallel admits into ONE free bed -> exactly 1 x 201 and 4 x 409', async () => {
    const targetBedId = bedIcu._id.toString();

    const responses = await Promise.all(
      patients.map((p) =>
        request(app)
          .post('/api/admissions')
          .set('Authorization', `Bearer ${staffToken}`)
          .send({
            patientId: p._id,
            bedId: targetBedId,
            doctorId,
            reason: 'Concurrent race test',
          })
      )
    );

    const statuses = responses.map((r) => r.status).sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409, 409, 409, 409]);

    const winner = responses.find((r) => r.status === 201);
    const updatedBed = await Bed.findById(targetBedId);
    expect(updatedBed.status).toBe('occupied');
    expect(String(updatedBed.currentAdmission)).toBe(winner.body.data._id);

    const activeAdmissionsForBed = await Admission.countDocuments({
      status: 'admitted',
      'bedStays.bed': bedIcu._id,
    });
    expect(activeAdmissionsForBed).toBe(1);
  });
});
