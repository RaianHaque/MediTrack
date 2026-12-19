import dotenv from 'dotenv';
import mongoose from 'mongoose';
import connectDB from './config/db.js';
import User from './models/User.js';
import Counter from './models/Counter.js';
import Patient from './models/Patient.js';
import { nextPatientId } from './services/patientIdService.js';

dotenv.config();

const SEED_USERS = [
  {
    name: 'Admin User',
    email: 'admin@meditrack.com',
    password: 'Admin@123',
    role: 'admin',
  },
  {
    name: 'Dr. Sarah Khan',
    email: 'doctor@meditrack.com',
    password: 'Doctor@123',
    role: 'doctor',
    specialization: 'Cardiology',
  },
  {
    name: 'Staff Member',
    email: 'staff@meditrack.com',
    password: 'Staff@123',
    role: 'staff',
  },
];

const SEED_PATIENTS = [
  {
    name: 'Arif Rahman',
    dob: new Date('1990-04-12'),
    gender: 'male',
    phone: '01711000001',
    bloodGroup: 'A+',
    address: 'House 12, Road 5, Dhanmondi, Dhaka',
    emergencyContact: { name: 'Nusrat Rahman', phone: '01711000011' },
    allergies: ['Penicillin'],
  },
  {
    name: 'Mehedi Hasan',
    dob: new Date('1985-08-23'),
    gender: 'male',
    phone: '01711000002',
    bloodGroup: 'O+',
    address: 'Flat 4B, Banani, Dhaka',
    emergencyContact: { name: 'Farhana Hasan', phone: '01711000012' },
    allergies: [],
  },
  {
    name: 'Tania Akter',
    dob: new Date('1996-11-05'),
    gender: 'female',
    phone: '01711000003',
    bloodGroup: 'B+',
    address: 'Sector 7, Uttara, Dhaka',
    emergencyContact: { name: 'Kamrul Akter', phone: '01711000013' },
    allergies: ['Sulfa drugs'],
  },
  {
    name: 'Rafiqul Islam',
    dob: new Date('1972-01-30'),
    gender: 'male',
    phone: '01711000004',
    bloodGroup: 'AB+',
    address: 'Mirpur 10, Dhaka',
    emergencyContact: { name: 'Salma Islam', phone: '01711000014' },
    allergies: ['Aspirin'],
  },
  {
    name: 'Sadia Afrin',
    dob: new Date('2001-06-17'),
    gender: 'female',
    phone: '01711000005',
    bloodGroup: 'O-',
    address: 'Gulshan 2, Dhaka',
    emergencyContact: { name: 'Tariq Afrin', phone: '01711000015' },
    allergies: [],
  },
];

const seed = async () => {
  const shouldReset = process.argv.includes('--reset');
  await connectDB();

  if (shouldReset) {
    await Promise.all([
      Patient.deleteMany({}),
      Counter.deleteMany({}),
      User.deleteMany({}),
    ]);
    console.log('Cleared existing collections');
  }

  await Promise.all([
    User.init(),
    Patient.init(),
    Counter.init(),
  ]);

  let staffUser = null;
  for (const data of SEED_USERS) {
    let user = await User.findOne({ email: data.email });
    if (!user) {
      user = await User.create(data);
      console.log(`Seeded user: ${data.email} (${data.role})`);
    } else {
      console.log(`Skipped existing user: ${data.email}`);
    }
    if (data.role === 'staff') {
      staffUser = user;
    }
  }

  for (const p of SEED_PATIENTS) {
    const existing = await Patient.findOne({ phone: p.phone });
    if (!existing) {
      const patientId = await nextPatientId();
      await Patient.create({ ...p, patientId, createdBy: staffUser._id });
      console.log(`Seeded patient: ${patientId} - ${p.name}`);
    } else {
      console.log(`Skipped existing patient: ${p.name}`);
    }
  }

  console.log('Seed completed');
  await mongoose.disconnect();
};

seed().catch(async (err) => {
  console.error('Seed failed:', err);
  await mongoose.disconnect();
  process.exit(1);
});
