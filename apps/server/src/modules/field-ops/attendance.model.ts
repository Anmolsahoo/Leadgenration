import { Schema, model } from 'mongoose';

export const attendanceStatuses = ['CHECKED_IN', 'CHECKED_OUT'] as const;

const attendanceSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    userName: { type: String, required: true, trim: true },
    userRole: { type: String, required: true, trim: true },
    date: { type: String, required: true, index: true },
    checkInTime: { type: Date, required: true },
    checkInNotes: { type: String, trim: true, maxlength: 2000, default: '' },
    checkOutTime: { type: Date, default: null },
    checkOutNotes: { type: String, trim: true, maxlength: 2000, default: '' },
    durationMinutes: { type: Number, default: null },
    status: { type: String, required: true, enum: attendanceStatuses, default: 'CHECKED_IN', index: true },
  },
  { timestamps: true, versionKey: false },
);

attendanceSchema.index({ userId: 1, date: -1 });
attendanceSchema.index({ userId: 1, status: 1 });
attendanceSchema.index({ date: -1 });

export const AttendanceModel = model('Attendance', attendanceSchema);
