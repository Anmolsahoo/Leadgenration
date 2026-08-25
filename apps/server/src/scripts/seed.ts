import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ArgonPasswordService } from '../modules/auth/password.service.js';
import { UserModel } from '../modules/users/user.model.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });

const DEFAULT_PASSWORD = 'Password12345!';

const usersToSeed = [
  {
    email: 'admin@leadsphere.com',
    password: DEFAULT_PASSWORD,
    displayName: 'Admin User',
    role: 'ADMIN' as const,
    status: 'ACTIVE' as const,
  },
  {
    email: 'senpa@gmail.com',
    password: DEFAULT_PASSWORD,
    displayName: 'Ranjan Sharma',
    role: 'LEAD_EXECUTIVE_MANAGER' as const,
    status: 'ACTIVE' as const,
  },
  {
    email: 'manager@leadsphere.com',
    password: DEFAULT_PASSWORD,
    displayName: 'Lead Executive Manager',
    role: 'LEAD_EXECUTIVE_MANAGER' as const,
    status: 'ACTIVE' as const,
  },
  {
    email: 'executive@leadsphere.com',
    password: DEFAULT_PASSWORD,
    displayName: 'Alex Executive',
    role: 'EXECUTIVE' as const,
    status: 'ACTIVE' as const,
  },
  {
    email: 'executive2@leadsphere.com',
    password: DEFAULT_PASSWORD,
    displayName: 'Sarah Field Lead',
    role: 'FIELD_EXECUTIVE' as const,
    status: 'ACTIVE' as const,
  },
  {
    email: 'demo@leadsphere.com',
    password: DEFAULT_PASSWORD,
    displayName: 'Demo User',
    role: 'USER' as const,
    status: 'ACTIVE' as const,
  },
];

async function seed() {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27018/leadsphere';
  console.log(`Connecting to MongoDB at ${mongoUri}...`);
  await mongoose.connect(mongoUri);

  const passwordService = new ArgonPasswordService();

  for (const user of usersToSeed) {
    const passwordHash = await passwordService.hash(user.password);
    const existing = await UserModel.findOne({ email: user.email });

    if (existing) {
      existing.passwordHash = passwordHash;
      existing.displayName = user.displayName;
      existing.role = user.role;
      existing.status = user.status;
      await existing.save();
      console.log(`✓ Updated user: ${user.email} (Role: ${user.role})`);
    } else {
      await UserModel.create({
        email: user.email,
        passwordHash,
        displayName: user.displayName,
        role: user.role,
        status: user.status,
      });
      console.log(`✓ Created user: ${user.email} (Role: ${user.role})`);
    }
  }

  console.log('\nSeed completed successfully!');
  console.log('--------------------------------------------------');
  console.log(`Login Email (Admin): admin@leadsphere.com`);
  console.log(`Login Email (Demo):  demo@leadsphere.com`);
  console.log(`Password:            ${DEFAULT_PASSWORD}`);
  console.log('--------------------------------------------------');

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Failed to seed database:', err);
  process.exit(1);
});
