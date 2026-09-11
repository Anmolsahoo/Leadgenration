import mongoose, { Types, isValidObjectId } from 'mongoose';
import { NotificationModel, type NotificationType } from './notification.model.js';
import { FieldVisitModel } from '../field-ops/field-visit.model.js';
import { LeadFollowUpModel } from '../leads/lead-follow-up.model.js';
import { SavedLeadModel } from '../leads/saved-lead.model.js';

export interface NotificationItem {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  clientName?: string | null;
  visitId?: string | null;
  leadId?: string | null;
  followUpId?: string | null;
  scheduledAt?: string | null;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
}

function parseVisitDateTime(scheduledDate: string, scheduledTime?: string | null): Date | null {
  if (!scheduledDate) return null;
  let datePart = scheduledDate;
  let timePart = scheduledTime || '09:00';
  if (scheduledDate.includes('T')) {
    const parts = scheduledDate.split('T');
    datePart = parts[0] || '';
    if (!scheduledTime && parts[1]) {
      timePart = parts[1].slice(0, 5);
    }
  }
  if (!/^\d{2}:\d{2}/.test(timePart)) {
    timePart = '09:00';
  }
  const isoStr = `${datePart}T${timePart.slice(0, 5)}:00`;
  const d = new Date(isoStr);
  return isNaN(d.getTime()) ? null : d;
}

export class NotificationService {
  private static intervalRunning = false;

  constructor() {
    if (!NotificationService.intervalRunning) {
      NotificationService.intervalRunning = true;
      // Immediate run on startup
      void this.processReminders().catch((err) => {
        console.warn('[NotificationService] Startup processReminders error:', err);
      });
      // Background in-process timer every 60s as a resilient fallback
      const timer = setInterval(() => {
        void this.processReminders().catch((err) => {
          console.warn('[NotificationService] In-process processReminders error:', err);
        });
      }, 60_000);
      timer.unref?.();
    }
  }

  public async listNotifications(userId: string, limit = 50): Promise<{ notifications: NotificationItem[]; unreadCount: number }> {
    if (!isValidObjectId(userId)) {
      return { notifications: [], unreadCount: 0 };
    }
    const userObjId = new Types.ObjectId(userId);
    const [docs, unreadCount] = await Promise.all([
      NotificationModel.find({ userId: userObjId })
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean()
        .exec(),
      NotificationModel.countDocuments({ userId: userObjId, isRead: false }).exec(),
    ]);

    const notifications: NotificationItem[] = docs.map((doc) => ({
      id: doc._id.toString(),
      userId: doc.userId.toString(),
      type: doc.type as NotificationType,
      title: doc.title,
      body: doc.body,
      clientName: doc.clientName ?? null,
      visitId: doc.visitId ? doc.visitId.toString() : null,
      leadId: doc.leadId ? doc.leadId.toString() : null,
      followUpId: doc.followUpId ? doc.followUpId.toString() : null,
      scheduledAt: doc.scheduledAt ? new Date(doc.scheduledAt).toISOString() : null,
      isRead: doc.isRead,
      readAt: doc.readAt ? new Date(doc.readAt).toISOString() : null,
      createdAt: new Date((doc as any).createdAt).toISOString(),
    }));

    return { notifications, unreadCount };
  }

  public async markAsRead(notificationId: string, userId: string): Promise<boolean> {
    if (!isValidObjectId(notificationId) || !isValidObjectId(userId)) return false;
    const res = await NotificationModel.updateOne(
      { _id: new Types.ObjectId(notificationId), userId: new Types.ObjectId(userId) },
      { $set: { isRead: true, readAt: new Date() } },
    ).exec();
    return res.modifiedCount > 0;
  }

  public async markAllAsRead(userId: string): Promise<number> {
    if (!isValidObjectId(userId)) return 0;
    const res = await NotificationModel.updateMany(
      { userId: new Types.ObjectId(userId), isRead: false },
      { $set: { isRead: true, readAt: new Date() } },
    ).exec();
    return res.modifiedCount;
  }

  public async clearAllNotifications(userId: string): Promise<number> {
    if (!isValidObjectId(userId)) return 0;
    const res = await NotificationModel.deleteMany({
      userId: new Types.ObjectId(userId),
    }).exec();
    return res.deletedCount;
  }

  public async deleteNotification(notificationId: string, userId: string): Promise<boolean> {
    if (!isValidObjectId(notificationId) || !isValidObjectId(userId)) return false;
    const res = await NotificationModel.deleteOne({
      _id: new Types.ObjectId(notificationId),
      userId: new Types.ObjectId(userId),
    }).exec();
    return res.deletedCount > 0;
  }

  public async createNotification(data: {
    userId: Types.ObjectId | string;
    type: NotificationType;
    title: string;
    body: string;
    clientName?: string | null | undefined;
    visitId?: Types.ObjectId | string | null | undefined;
    leadId?: Types.ObjectId | string | null | undefined;
    followUpId?: Types.ObjectId | string | null | undefined;
    scheduledAt?: Date | null | undefined;
  }): Promise<void> {
    const userObjId = new Types.ObjectId(data.userId.toString());
    const dedupQuery: Record<string, any> = {
      userId: userObjId,
      type: data.type,
    };
    if (data.visitId) dedupQuery.visitId = new Types.ObjectId(data.visitId.toString());
    if (data.followUpId) dedupQuery.followUpId = new Types.ObjectId(data.followUpId.toString());

    const existing = await NotificationModel.findOne(dedupQuery).lean().exec();
    if (existing) {
      return;
    }

    await NotificationModel.create({
      userId: userObjId,
      type: data.type,
      title: data.title,
      body: data.body,
      clientName: data.clientName ?? null,
      visitId: data.visitId ? new Types.ObjectId(data.visitId.toString()) : null,
      leadId: data.leadId ? new Types.ObjectId(data.leadId.toString()) : null,
      followUpId: data.followUpId ? new Types.ObjectId(data.followUpId.toString()) : null,
      scheduledAt: data.scheduledAt ?? null,
      isRead: false,
    });
  }

  public async processReminders(): Promise<{ visitsProcessed: number; followUpsProcessed: number }> {
    const now = new Date();
    let visitsProcessed = 0;
    let followUpsProcessed = 0;

    // ─── 1. Field Visits Reminders ───────────────────────────────────────────
    const visits = await FieldVisitModel.find({
      status: mongoose.trusted({ $in: ['SCHEDULED', 'ACTIVE', 'PENDING'] }),
      sourceLeadFollowUpId: null, // Process only primary field visits here; follow-ups are handled in Section 2
      $or: [{ reminder1hSent: false }, { reminder30mSent: false }],
    }).exec();

    for (const v of visits) {
      const scheduledDateTime = parseVisitDateTime(v.scheduledDate, v.scheduledTime);
      if (!scheduledDateTime) continue;

      const diffMs = scheduledDateTime.getTime() - now.getTime();
      const diffMinutes = diffMs / (1000 * 60);

      const clientName = v.clientName || 'Client';
      const timeDisplay = v.scheduledTime || scheduledDateTime.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

      // Target users to notify: executive, manager, and creator
      const targetUserIds: Types.ObjectId[] = [];
      if (v.executiveId) targetUserIds.push(new Types.ObjectId(v.executiveId.toString()));
      if (v.managerId && !targetUserIds.some((id) => id.toString() === v.managerId!.toString())) {
        targetUserIds.push(new Types.ObjectId(v.managerId.toString()));
      }
      if (v.createdBy && !targetUserIds.some((id) => id.toString() === v.createdBy!.toString())) {
        targetUserIds.push(new Types.ObjectId(v.createdBy.toString()));
      }

      // Check 1 Hour window (between 31 and 61 minutes before)
      if (diffMinutes <= 61 && diffMinutes > 31 && !v.reminder1hSent) {
        const claim = await FieldVisitModel.updateOne(
          { _id: v._id, reminder1hSent: false },
          { $set: { reminder1hSent: true } },
        ).exec();
        if (claim.modifiedCount > 0) {
          for (const uid of targetUserIds) {
            await this.createNotification({
              userId: uid,
              type: 'VISIT_REMINDER_1H',
              title: `⏰ 1-Hour Reminder: Visit with ${clientName}`,
              body: `Upcoming visit scheduled at ${timeDisplay} on ${v.scheduledDate}. Location: ${v.visitAddress || 'Client site'}.`,
              clientName,
              visitId: v._id,
              leadId: v.leadId,
              scheduledAt: scheduledDateTime,
            });
          }
          v.reminder1hSent = true;
          visitsProcessed++;
        }
      }

      // Check 30 Minutes window (between -15 and 31 minutes before)
      if (diffMinutes <= 31 && diffMinutes >= -15 && !v.reminder30mSent) {
        const claim = await FieldVisitModel.updateOne(
          { _id: v._id, reminder30mSent: false },
          { $set: { reminder30mSent: true } },
        ).exec();
        if (claim.modifiedCount > 0) {
          for (const uid of targetUserIds) {
            await this.createNotification({
              userId: uid,
              type: 'VISIT_REMINDER_30M',
              title: `🚨 30-Min Reminder: Visit with ${clientName}`,
              body: `Visit starts in ~30 minutes at ${timeDisplay}. Prepare to check in and review action plan.`,
              clientName,
              visitId: v._id,
              leadId: v.leadId,
              scheduledAt: scheduledDateTime,
            });
          }
          v.reminder30mSent = true;
          visitsProcessed++;
        }
      }
    }

    // ─── 2. Follow-Ups Reminders ─────────────────────────────────────────────
    const followUps = await LeadFollowUpModel.find({
      status: 'PENDING',
      dueAt: mongoose.trusted({ $exists: true, $ne: null }),
      $or: [{ reminder1hSent: false }, { reminder30mSent: false }],
    }).exec();

    for (const fu of followUps) {
      const dueAt = new Date(fu.dueAt);
      if (isNaN(dueAt.getTime())) continue;

      const diffMs = dueAt.getTime() - now.getTime();
      const diffMinutes = diffMs / (1000 * 60);

      const lead = await SavedLeadModel.findById(fu.leadId).lean().exec();
      const clientName = (lead as any)?.business?.name || (lead as any)?.businessSnapshot?.name || 'Client';
      const timeDisplay = dueAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

      const fuTargetUserIds: Types.ObjectId[] = [];
      if (fu.assignedToUserId) fuTargetUserIds.push(new Types.ObjectId(fu.assignedToUserId.toString()));
      if (lead?.userId && !fuTargetUserIds.some((id) => id.toString() === lead.userId.toString())) {
        fuTargetUserIds.push(new Types.ObjectId(lead.userId.toString()));
      }

      // Check 1 Hour window (between 31 and 61 minutes before)
      if (diffMinutes <= 61 && diffMinutes > 31 && !fu.reminder1hSent) {
        const claim = await LeadFollowUpModel.updateOne(
          { _id: fu._id, reminder1hSent: false },
          { $set: { reminder1hSent: true } },
        ).exec();
        if (claim.modifiedCount > 0) {
          for (const uid of fuTargetUserIds) {
            await this.createNotification({
              userId: uid,
              type: 'FOLLOWUP_REMINDER_1H',
              title: `⏰ 1-Hour Reminder: Follow-up for ${clientName}`,
              body: `Follow-up call/meeting scheduled for ${timeDisplay}. Reason: ${fu.reason || 'Client Follow-up'}.`,
              clientName,
              leadId: fu.leadId,
              followUpId: fu._id,
              scheduledAt: dueAt,
            });
          }
          fu.reminder1hSent = true;
          followUpsProcessed++;
        }
      }

      // Check 30 Minutes window (between -15 and 31 minutes before)
      if (diffMinutes <= 31 && diffMinutes >= -15 && !fu.reminder30mSent) {
        const claim = await LeadFollowUpModel.updateOne(
          { _id: fu._id, reminder30mSent: false },
          { $set: { reminder30mSent: true } },
        ).exec();
        if (claim.modifiedCount > 0) {
          for (const uid of fuTargetUserIds) {
            await this.createNotification({
              userId: uid,
              type: 'FOLLOWUP_REMINDER_30M',
              title: `🚨 30-Min Reminder: Follow-up for ${clientName}`,
              body: `Follow-up call due in ~30 minutes (${timeDisplay}). Reason: ${fu.reason || 'Client Follow-up'}.`,
              clientName,
              leadId: fu.leadId,
              followUpId: fu._id,
              scheduledAt: dueAt,
            });
          }
          fu.reminder30mSent = true;
          followUpsProcessed++;
        }
      }
    }

    return { visitsProcessed, followUpsProcessed };
  }
}
