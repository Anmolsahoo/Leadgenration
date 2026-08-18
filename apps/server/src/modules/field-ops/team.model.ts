import { Schema, model } from 'mongoose';

export const teamStatuses = ['ACTIVE', 'INACTIVE'] as const;

const fieldOpsTeamSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    code: { type: String, required: true, trim: true, uppercase: true, maxlength: 20 },
    managerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    description: { type: String, trim: true, maxlength: 500, default: null },
    status: { type: String, required: true, enum: teamStatuses, default: 'ACTIVE' },
  },
  { timestamps: true, versionKey: false },
);

fieldOpsTeamSchema.index({ managerId: 1 });
fieldOpsTeamSchema.index({ code: 1 }, { unique: true });
fieldOpsTeamSchema.index({ status: 1 });

export const FieldOpsTeamModel = model('FieldOpsTeam', fieldOpsTeamSchema);
