import { Schema, model } from 'mongoose';

export const userRoles = [
  'ADMIN',
  'MANAGER',
  'MEMBER',
  'USER',
  'EXECUTIVE',
  'LEAD_EXECUTIVE_MANAGER',
  'FIELD_EXECUTIVE',
] as const;
export const userStatuses = ['ACTIVE', 'SUSPENDED', 'DELETED'] as const;

const userSchema = new Schema(
  {
    email: { type: String, required: true, trim: true, lowercase: true },
    passwordHash: { type: String, select: false },
    googleSubject: { type: String, trim: true, select: false },
    displayName: { type: String, required: true, trim: true, maxlength: 120 },
    role: { type: String, required: true, enum: userRoles, default: 'MEMBER' },
    status: { type: String, required: true, enum: userStatuses, default: 'ACTIVE' },
    lastLoginAt: { type: Date },
    // Field-ops hierarchy fields (optional, backward-compatible)
    managerId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    teamId: { type: Schema.Types.ObjectId, ref: 'FieldOpsTeam', default: null },
    employeeId: { type: String, trim: true, maxlength: 50, default: null },
    phone: { type: String, trim: true, maxlength: 20, default: null },
  },
  { timestamps: true, versionKey: false },
);

userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ googleSubject: 1 }, { unique: true, sparse: true });
userSchema.index({ role: 1 });
userSchema.index({ createdAt: -1 });
userSchema.index({ managerId: 1 }, { sparse: true });
userSchema.index({ teamId: 1 }, { sparse: true });
userSchema.index({ employeeId: 1 }, { unique: true, sparse: true });

export const UserModel = model('User', userSchema);
