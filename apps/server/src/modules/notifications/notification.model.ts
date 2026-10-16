import { Schema, model } from 'mongoose';

export const notificationTypes = [
  'VISIT_REMINDER_1H',
  'VISIT_REMINDER_30M',
  'FOLLOWUP_REMINDER_1H',
  'FOLLOWUP_REMINDER_30M',
  'GENERAL',
] as const;

export type NotificationType = (typeof notificationTypes)[number];

const notificationSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: notificationTypes, required: true },
    title: { type: String, required: true, trim: true },
    body: { type: String, required: true, trim: true },
    clientName: { type: String, trim: true, default: null },
    clientPhone: { type: String, trim: true, default: null },
    visitAddress: { type: String, trim: true, default: null },
    visitId: { type: Schema.Types.ObjectId, ref: 'FieldVisit', default: null },
    leadId: { type: Schema.Types.ObjectId, ref: 'SavedLead', default: null },
    followUpId: { type: Schema.Types.ObjectId, ref: 'LeadFollowUp', default: null },
    scheduledAt: { type: Date, default: null },
    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
);

notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, createdAt: -1 });

export const NotificationModel = model('Notification', notificationSchema);
