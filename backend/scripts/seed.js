import mongoose from 'mongoose';
import { connectDatabase } from '../config/db.js';
import { Department } from '../models/Department.js';

/**
 * Seeds base organizational departments only (no default user accounts or passwords).
 * Register HR Administrator, Manager, and Employee accounts directly via /register.
 */
async function upsertDepartment(name, code, description) {
  let dept = await Department.findOne({ code });
  if (!dept) {
    dept = await Department.create({ name, code, description });
  }
  return dept;
}

async function seed() {
  await connectDatabase();
  console.log('Seeding base departments (no default user credentials)...');

  await upsertDepartment(
    'Engineering',
    'ENG',
    'Product engineering, API services, and platform reliability.'
  );
  await upsertDepartment(
    'Human Resources & Operations',
    'HR',
    'People operations, workplace policies, and onboarding.'
  );
  await upsertDepartment(
    'Marketing & Growth',
    'MKT',
    'Brand, content, demand generation, and customer insights.'
  );
  await upsertDepartment(
    'Finance & Legal',
    'FIN',
    'Accounting, budgeting, compliance, and contracts.'
  );

  console.log('Base departments are ready. Register accounts directly from the app (/register).');
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
