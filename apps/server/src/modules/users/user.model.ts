import { Schema, model } from 'mongoose';

export const userRoles = ['USER', 'ADMIN', 'EXECUTIVE'] as const;
export const userStatuses = ['ACTIVE', 'SUSPENDED', 'DELETED'] as const;

const userSchema = new Schema(
  {
    email: { type: String, required: true, trim: true, lowercase: true },
    passwordHash: { type: String, select: false },
    googleSubject: { type: String, trim: true, select: false },
    displayName: { type: String, required: true, trim: true, maxlength: 120 },
    role: { type: String, required: true, enum: userRoles, default: 'USER' },
    status: { type: String, required: true, enum: userStatuses, default: 'ACTIVE' },
    lastLoginAt: { type: Date },
  },
  { timestamps: true, versionKey: false },
);

userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ googleSubject: 1 }, { unique: true, sparse: true });
userSchema.index({ role: 1 });
userSchema.index({ createdAt: -1 });

export const UserModel = model('User', userSchema);
