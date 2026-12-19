import dotenv from 'dotenv';
import mongoose from 'mongoose';
import connectDB from './config/db.js';
import User from './models/User.js';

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

const seed = async () => {
  const shouldReset = process.argv.includes('--reset');
  await connectDB();

  if (shouldReset) {
    await User.deleteMany({});
    console.log('Cleared existing users');
  }

  await User.init();

  for (const data of SEED_USERS) {
    const existing = await User.findOne({ email: data.email });
    if (!existing) {
      await User.create(data);
      console.log(`Seeded user: ${data.email} (${data.role})`);
    } else {
      console.log(`Skipped existing user: ${data.email}`);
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
