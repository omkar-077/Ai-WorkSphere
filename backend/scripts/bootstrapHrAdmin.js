import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { connectDatabase } from '../config/db.js';
import { User } from '../models/User.js';
import { ROLES } from '../utils/constants.js';

const bootstrapSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  password: z
    .string()
    .min(8)
    .regex(/[A-Z]/)
    .regex(/[a-z]/)
    .regex(/[0-9]/)
    .regex(/[^A-Za-z0-9]/),
});

async function bootstrapHrAdmin() {
  const parsed = bootstrapSchema.safeParse({
    fullName: process.env.BOOTSTRAP_HR_NAME,
    email: process.env.BOOTSTRAP_HR_EMAIL,
    password: process.env.BOOTSTRAP_HR_PASSWORD,
  });
  if (!parsed.success) {
    throw new Error(
      'Set BOOTSTRAP_HR_NAME, BOOTSTRAP_HR_EMAIL, and a strong BOOTSTRAP_HR_PASSWORD before running.'
    );
  }

  await connectDatabase();
  try {
    if (await User.exists({ role: ROLES.HR_ADMIN })) {
      throw new Error('An HR administrator already exists; bootstrap can only run once.');
    }

    await User.create({
      fullName: parsed.data.fullName,
      email: parsed.data.email,
      passwordHash: await bcrypt.hash(parsed.data.password, 12),
      role: ROLES.HR_ADMIN,
      isActive: true,
      registrationSource: 'admin',
    });

    console.log('Initial HR administrator created successfully.');
  } finally {
    await mongoose.disconnect();
  }
}

bootstrapHrAdmin().catch((err) => {
  console.error(`HR administrator bootstrap failed: ${err.message}`);
  process.exitCode = 1;
});
