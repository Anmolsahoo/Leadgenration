import dns from 'node:dns';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ArgonPasswordService } from '../modules/auth/password.service.js';
import { UserModel } from '../modules/users/user.model.js';
import { AccessCodeModel } from '../modules/field-ops/access-code.model.js';
import { FieldOpsService } from '../modules/field-ops/field-ops.service.js';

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
    accessCode: 'LS-ADMIN1',
    assignedType: 'MANAGER' as const,
    employeeId: 'EMP-ADMIN01',
  },
  {
    email: 'senpa@gmail.com',
    password: DEFAULT_PASSWORD,
    displayName: 'Ranjan Sharma',
    role: 'LEAD_EXECUTIVE_MANAGER' as const,
    status: 'ACTIVE' as const,
    accessCode: 'LS-SENPA1',
    assignedType: 'MANAGER' as const,
    employeeId: 'EMP-SENPA01',
  },
  {
    email: 'manager@leadsphere.com',
    password: DEFAULT_PASSWORD,
    displayName: 'Lead Executive Manager',
    role: 'LEAD_EXECUTIVE_MANAGER' as const,
    status: 'ACTIVE' as const,
    accessCode: 'LS-MGR01',
    assignedType: 'MANAGER' as const,
    employeeId: 'EMP-MGR01',
  },
  {
    email: 'executive@leadsphere.com',
    password: DEFAULT_PASSWORD,
    displayName: 'Alex Executive',
    role: 'EXECUTIVE' as const,
    status: 'ACTIVE' as const,
    accessCode: 'LS-EXEC01',
    assignedType: 'FIELD_EXECUTIVE' as const,
    employeeId: 'EMP-EXEC01',
  },
  {
    email: 'executive2@leadsphere.com',
    password: DEFAULT_PASSWORD,
    displayName: 'Sarah Field Lead',
    role: 'FIELD_EXECUTIVE' as const,
    status: 'ACTIVE' as const,
    accessCode: 'LS-EXEC02',
    assignedType: 'FIELD_EXECUTIVE' as const,
    employeeId: 'EMP-EXEC02',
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
  const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/leadsphere';
  if (mongoUri.startsWith('mongodb+srv://')) {
    try {
      dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);
    } catch {
      // Ignore if custom DNS servers cannot be configured
    }
  }
  console.log('Connecting to MongoDB...');
  await mongoose.connect(mongoUri);

  // Clean up any legacy employeeId: null to avoid sparse index collisions
  await UserModel.updateMany({ employeeId: null }, { $unset: { employeeId: 1 } });

  const passwordService = new ArgonPasswordService();
  const adminUser = await UserModel.findOne({ email: 'admin@leadsphere.com' });

  for (const user of usersToSeed) {
    const passwordHash = await passwordService.hash(user.password);
    let userRecord = await UserModel.findOne({ email: user.email });

    if (userRecord) {
      userRecord.passwordHash = passwordHash;
      userRecord.displayName = user.displayName;
      userRecord.role = user.role;
      userRecord.status = user.status;
      if (user.employeeId) userRecord.employeeId = user.employeeId;
      await userRecord.save();
      console.log(`✓ Updated user: ${user.email} (Role: ${user.role})`);
    } else {
      userRecord = await UserModel.create({
        email: user.email,
        passwordHash,
        displayName: user.displayName,
        role: user.role,
        status: user.status,
        ...(user.employeeId ? { employeeId: user.employeeId } : {}),
      });
      console.log(`✓ Created user: ${user.email} (Role: ${user.role})`);
    }

    if (user.accessCode && user.assignedType) {
      const hashedCode = await passwordService.hash(user.accessCode);
      const createdBy = adminUser?._id ?? userRecord._id;
      await AccessCodeModel.findOneAndUpdate(
        { assignedTo: userRecord._id },
        {
          $set: {
            hashedCode,
            displayIdentifier: user.accessCode,
            assignedTo: userRecord._id,
            assignedType: user.assignedType,
            status: 'ACTIVE',
            createdBy,
            failedAttempts: 0,
            lockedUntil: null,
          },
        },
        { upsert: true, new: true },
      );
      console.log(`  └─ Access Code assigned: ${user.accessCode}`);
    }
  }

  const fieldOpsService = new FieldOpsService();
  const cleanupResult = await fieldOpsService.cleanupDuplicateVisits();
  console.log(`✓ Field Ops deduplication completed: removed ${cleanupResult.removedCount} duplicate records.`);

  console.log('\nSeed completed successfully!');
  console.log('--------------------------------------------------');
  console.log(`Admin Login:          admin@leadsphere.com / ${DEFAULT_PASSWORD}`);
  console.log(
    `Manager Login:        manager@leadsphere.com / ${DEFAULT_PASSWORD} (Code: LS-MGR01)`,
  );
  console.log(`Manager (Senpa):      senpa@gmail.com / ${DEFAULT_PASSWORD} (Code: LS-SENPA1)`);
  console.log(
    `Executive Login:      executive@leadsphere.com / ${DEFAULT_PASSWORD} (Code: LS-EXEC01)`,
  );
  console.log(
    `Field Exec Login:     executive2@leadsphere.com / ${DEFAULT_PASSWORD} (Code: LS-EXEC02)`,
  );
  console.log('--------------------------------------------------');

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Failed to seed database:', err);
  process.exit(1);
});
