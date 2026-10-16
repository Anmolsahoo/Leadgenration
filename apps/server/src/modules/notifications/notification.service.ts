import mongoose, { Types, isValidObjectId } from 'mongoose';
import webpush from 'web-push';
import { env } from '../../config/env.js';
import { NotificationModel, type NotificationType } from './notification.model.js';
import { PushSubscriptionModel } from './push-subscription.model.js';
import { FieldVisitModel } from '../field-ops/field-visit.model.js';
import { LeadFollowUpModel } from '../leads/lead-follow-up.model.js';
import { SavedLeadModel } from '../leads/saved-lead.model.js';
import { UserModel } from '../users/user.model.js';

try {
  webpush.setVapidDetails(env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);
} catch (err) {
  console.warn('[NotificationService] VAPID configuration error:', err);
}

export interface NotificationItem {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  clientName?: string | null;
  clientPhone?: string | null;
  visitAddress?: string | null;
  visitId?: string | null;
  leadId?: string | null;
  followUpId?: string | null;
  scheduledAt?: string | null;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
}

export function parseVisitDateTime(scheduledDate: string | Date, scheduledTime?: string | null): Date | null {
  if (!scheduledDate) return null;
  if (scheduledDate instanceof Date) {
    if (isNaN(scheduledDate.getTime())) return null;
    scheduledDate = scheduledDate.toISOString();
  }

  const dateStr = String(scheduledDate).trim();
  if (!dateStr) return null;

  // Extract year, month, day reliably (handling YYYY-MM-DD, ISO string, etc.)
  let year: number;
  let month: number;
  let day: number;

  const ymdMatch = dateStr.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (ymdMatch && ymdMatch[1] && ymdMatch[2] && ymdMatch[3]) {
    year = parseInt(ymdMatch[1], 10);
    month = parseInt(ymdMatch[2], 10) - 1;
    day = parseInt(ymdMatch[3], 10);
  } else {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return null;
    year = d.getFullYear();
    month = d.getMonth();
    day = d.getDate();
  }

  // Parse time: handle "12:01", "12.01", "12:01 PM", "1:30 pm", "1.30 PM"
  let hours = 9;
  let minutes = 0;

  let timeStr = (scheduledTime || '').trim();
  if (!timeStr && dateStr.includes('T')) {
    const timePart = dateStr.split('T')[1];
    if (timePart) {
      timeStr = timePart.slice(0, 8);
    }
  }

  if (timeStr) {
    const isPM = /pm/i.test(timeStr);
    const isAM = /am/i.test(timeStr);

    // Normalize dots to colons: "12.01" -> "12:01"
    const cleaned = timeStr.replace(/[^\d:.]/g, '').replace('.', ':');
    const parts = cleaned.split(':');
    if (parts.length >= 2) {
      let h = parseInt(parts[0] || '0', 10);
      const m = parseInt(parts[1] || '0', 10);
      if (!isNaN(h) && !isNaN(m)) {
        if (isPM && h < 12) h += 12;
        if (isAM && h === 12) h = 0;
        hours = h;
        minutes = m;
      }
    } else if (parts.length === 1 && parts[0]) {
      let h = parseInt(parts[0], 10);
      if (!isNaN(h)) {
        if (isPM && h < 12) h += 12;
        if (isAM && h === 12) h = 0;
        hours = h;
      }
    }
  }

  const result = new Date(year, month, day, hours, minutes, 0, 0);
  return isNaN(result.getTime()) ? null : result;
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
      // Background in-process timer every 30s as a resilient fallback
      const timer = setInterval(() => {
        void this.processReminders().catch((err) => {
          console.warn('[NotificationService] In-process processReminders error:', err);
        });
      }, 30_000);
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
      clientPhone: (doc as any).clientPhone ?? null,
      visitAddress: (doc as any).visitAddress ?? null,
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

  public getVapidPublicKey(): string {
    return env.VAPID_PUBLIC_KEY;
  }

  public async subscribeToPush(
    userId: string,
    sub: { endpoint: string; keys: { p256dh: string; auth: string } },
    deviceType?: string,
    userAgent?: string,
  ): Promise<boolean> {
    if (!isValidObjectId(userId) || !sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth) {
      return false;
    }
    const userObjId = new Types.ObjectId(userId);
    await PushSubscriptionModel.findOneAndUpdate(
      { userId: userObjId, endpoint: sub.endpoint },
      {
        $set: {
          userId: userObjId,
          endpoint: sub.endpoint,
          keys: sub.keys,
          deviceType: deviceType || 'unknown',
          userAgent: userAgent || null,
        },
      },
      { upsert: true, new: true },
    ).exec();
    return true;
  }

  public async unsubscribeFromPush(userId: string, endpoint: string): Promise<boolean> {
    if (!isValidObjectId(userId) || !endpoint) return false;
    const res = await PushSubscriptionModel.deleteOne({
      userId: new Types.ObjectId(userId),
      endpoint,
    }).exec();
    return res.deletedCount > 0;
  }

  public async sendPushToUser(
    userId: string | Types.ObjectId,
    payload: {
      title: string;
      body: string;
      type?: string | undefined;
      data?: Record<string, any> | undefined;
      tag?: string | undefined;
    },
  ): Promise<number> {
    const userObjId = new Types.ObjectId(userId.toString());
    const subscriptions = await PushSubscriptionModel.find({ userId: userObjId }).lean().exec();
    if (!subscriptions || subscriptions.length === 0) return 0;

    const pushPayload = JSON.stringify({
      title: payload.title,
      body: payload.body,
      icon: '/favicon.ico',
      badge: '/favicon.ico',
      tag: payload.tag || `notif-${Date.now()}`,
      vibrate: [200, 100, 200],
      data: {
        url: payload.data?.url || '/field-ops',
        type: payload.type,
        ...payload.data,
      },
    });

    let sentCount = 0;
    const staleIds: Types.ObjectId[] = [];

    for (const sub of subscriptions) {
      if (!sub.endpoint || !sub.keys?.p256dh || !sub.keys?.auth) continue;
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.keys.p256dh,
              auth: sub.keys.auth,
            },
          },
          pushPayload,
        );
        sentCount++;
      } catch (err: any) {
        if (err?.statusCode === 404 || err?.statusCode === 410) {
          staleIds.push(sub._id);
        } else {
          console.warn('[NotificationService] Push delivery warning:', err?.message || err);
        }
      }
    }

    if (staleIds.length > 0) {
      await PushSubscriptionModel.deleteMany({ _id: mongoose.trusted({ $in: staleIds }) }).exec();
    }

    return sentCount;
  }

  public async createNotification(data: {
    userId: Types.ObjectId | string;
    type: NotificationType;
    title: string;
    body: string;
    clientName?: string | null | undefined;
    clientPhone?: string | null | undefined;
    visitAddress?: string | null | undefined;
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
      clientPhone: data.clientPhone ?? null,
      visitAddress: data.visitAddress ?? null,
      visitId: data.visitId ? new Types.ObjectId(data.visitId.toString()) : null,
      leadId: data.leadId ? new Types.ObjectId(data.leadId.toString()) : null,
      followUpId: data.followUpId ? new Types.ObjectId(data.followUpId.toString()) : null,
      scheduledAt: data.scheduledAt ?? null,
      isRead: false,
    });

    // Background push notification to device (Windows, Mac, Android) even when app is closed
    void this.sendPushToUser(userObjId, {
      title: data.title,
      body: data.body,
      type: data.type,
      tag: data.visitId ? `visit-${data.visitId}` : data.followUpId ? `followup-${data.followUpId}` : undefined,
      data: {
        url: data.visitId ? '/field-ops' : '/leads',
        visitId: data.visitId ? data.visitId.toString() : undefined,
        followUpId: data.followUpId ? data.followUpId.toString() : undefined,
        leadId: data.leadId ? data.leadId.toString() : undefined,
      },
    }).catch((err) => {
      console.warn('[NotificationService] Push dispatch warning:', err?.message || err);
    });
  }

  public async processReminders(): Promise<{ visitsProcessed: number; followUpsProcessed: number }> {
    const now = new Date();
    const notTrue = mongoose.trusted({ $ne: true });
    let visitsProcessed = 0;
    let followUpsProcessed = 0;

    // Fetch all ADMIN users once — they always receive every reminder regardless of visit ownership
    const adminUsers = await UserModel.find({ role: 'ADMIN' }).select('_id').lean().exec();
    const adminUserIds: Types.ObjectId[] = adminUsers.map((u) => new Types.ObjectId(u._id.toString()));

    // ─── 1. Field Visits Reminders ───────────────────────────────────────────
    const visits = await FieldVisitModel.find({
      status: mongoose.trusted({ $in: ['SCHEDULED', 'ACTIVE', 'PENDING'] }),
      $or: [{ reminder1hSent: notTrue }, { reminder30mSent: notTrue }],
    }).exec();

    for (const v of visits) {

      const scheduledDateTime = parseVisitDateTime(v.scheduledDate, v.scheduledTime);
      if (!scheduledDateTime) continue;

      const diffMs = scheduledDateTime.getTime() - now.getTime();
      const diffMinutes = diffMs / (1000 * 60);

      // Auto-expire stale visits older than 15 minutes past scheduled time
      if (diffMinutes < -15) {
        if (!v.reminder1hSent || !v.reminder30mSent) {
          await FieldVisitModel.updateOne(
            { _id: v._id },
            { $set: { reminder1hSent: true, reminder30mSent: true } },
          ).exec();
        }
        continue;
      }

      const clientName = v.clientName || 'Client';
      const timeDisplay = v.scheduledTime || scheduledDateTime.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

      // Target users to notify: executive, manager, creator, or assigned user + ALL admins
      const targetUserIds: Types.ObjectId[] = [];
      const addTarget = (idVal: any) => {
        if (idVal && isValidObjectId(idVal.toString())) {
          const str = idVal.toString();
          if (!targetUserIds.some((id) => id.toString() === str)) {
            targetUserIds.push(new Types.ObjectId(str));
          }
        }
      };
      addTarget(v.executiveId);
      addTarget(v.managerId);
      addTarget(v.createdBy);
      // Always notify admin users so the business owner always gets reminders
      for (const adminId of adminUserIds) {
        addTarget(adminId);
      }


      // If appointment is already within 50 minutes, the 1-hour window has already passed;
      // mark reminder1hSent: true so we never send a misleading 1-hour alert at 45 or 40 minutes.
      if (diffMinutes < 50 && !v.reminder1hSent) {
        await FieldVisitModel.updateOne(
          { _id: v._id, reminder1hSent: notTrue },
          { $set: { reminder1hSent: true } },
        ).exec();
        v.reminder1hSent = true;
      }

      // Check 1-Hour window: triggers strictly between 50 and 60 minutes before scheduled time (exact 1 hour)
      if (diffMinutes <= 60 && diffMinutes >= 50 && !v.reminder1hSent) {
        const claim = await FieldVisitModel.updateOne(
          { _id: v._id, reminder1hSent: notTrue },
          { $set: { reminder1hSent: true } },
        ).exec();
        if (claim.modifiedCount > 0) {
          // If this visit was synced from a follow-up, mark the follow-up reminder sent too
          if (v.sourceLeadFollowUpId) {
            await LeadFollowUpModel.updateOne(
              { _id: v.sourceLeadFollowUpId },
              { $set: { reminder1hSent: true } },
            ).exec();
          }
          for (const uid of targetUserIds) {
            await this.createNotification({
              userId: uid,
              type: 'VISIT_REMINDER_1H',
              title: `⏰ 1-Hour Reminder: Visit with ${clientName}`,
              body: `Upcoming visit scheduled at ${timeDisplay} on ${v.scheduledDate}. Location: ${v.visitAddress || 'Client site'}.`,
              clientName,
              clientPhone: v.clientPhone || null,
              visitAddress: v.visitAddress || null,
              visitId: v._id,
              leadId: v.leadId,
              scheduledAt: scheduledDateTime,
            });
          }
          v.reminder1hSent = true;
          visitsProcessed++;
        }
      }

      // Check 30-Minutes window (between -15 and 30 minutes before scheduled time - exact 30 min)
      if (diffMinutes <= 30 && diffMinutes >= -15 && !v.reminder30mSent) {
        const claim = await FieldVisitModel.updateOne(
          { _id: v._id, reminder30mSent: notTrue },
          { $set: { reminder30mSent: true, reminder1hSent: true } },
        ).exec();
        if (claim.modifiedCount > 0) {
          // If this visit was synced from a follow-up, mark the follow-up reminder sent too
          if (v.sourceLeadFollowUpId) {
            await LeadFollowUpModel.updateOne(
              { _id: v.sourceLeadFollowUpId },
              { $set: { reminder30mSent: true, reminder1hSent: true } },
            ).exec();
          }
          for (const uid of targetUserIds) {
            await this.createNotification({
              userId: uid,
              type: 'VISIT_REMINDER_30M',
              title: `🚨 30-Min Reminder: Visit with ${clientName}`,
              body: `Visit starts in ~30 minutes at ${timeDisplay}. Prepare to check in and review action plan.`,
              clientName,
              clientPhone: v.clientPhone || null,
              visitAddress: v.visitAddress || null,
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
      $or: [{ reminder1hSent: notTrue }, { reminder30mSent: notTrue }],
    }).exec();

    for (const fu of followUps) {
      const dueAt = new Date(fu.dueAt);
      if (isNaN(dueAt.getTime())) continue;

      const diffMs = dueAt.getTime() - now.getTime();
      const diffMinutes = diffMs / (1000 * 60);

      // Auto-expire stale follow-ups older than 15 minutes past due time
      if (diffMinutes < -15) {
        if (!fu.reminder1hSent || !fu.reminder30mSent) {
          await LeadFollowUpModel.updateOne(
            { _id: fu._id },
            { $set: { reminder1hSent: true, reminder30mSent: true } },
          ).exec();
        }
        continue;
      }

      // If this follow-up has an active FieldVisit, field visit reminders manage notifications
      const hasActiveVisit = await FieldVisitModel.exists({
        sourceLeadFollowUpId: fu._id,
        status: mongoose.trusted({ $nin: ['CANCELLED', 'COMPLETED'] }),
      });
      if (hasActiveVisit) {
        await LeadFollowUpModel.updateOne(
          { _id: fu._id },
          { $set: { reminder1hSent: true, reminder30mSent: true } },
        ).exec();
        continue;
      }

      const lead = await SavedLeadModel.findById(fu.leadId).lean().exec();
      const clientName = (lead as any)?.business?.name || (lead as any)?.businessSnapshot?.name || 'Client';
      const clientPhone = (lead as any)?.business?.phone || (lead as any)?.businessSnapshot?.phone || (lead as any)?.phone || null;
      const visitAddress = (lead as any)?.business?.address || (lead as any)?.businessSnapshot?.address || (lead as any)?.address || null;
      const timeDisplay = dueAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

      const fuTargetUserIds: Types.ObjectId[] = [];
      const addFuTarget = (idVal: any) => {
        if (idVal && isValidObjectId(idVal.toString())) {
          const str = idVal.toString();
          if (!fuTargetUserIds.some((id) => id.toString() === str)) {
            fuTargetUserIds.push(new Types.ObjectId(str));
          }
        }
      };
      addFuTarget(fu.assignedToUserId);
      addFuTarget(lead?.userId);
      addFuTarget(lead?.assignedToUserId);
      // Always notify admin users so the business owner always gets reminders
      for (const adminId of adminUserIds) {
        addFuTarget(adminId);
      }


      // If follow-up is already within 50 minutes, the 1-hour window has already passed;
      // mark reminder1hSent: true so we never send a misleading 1-hour alert at 45 or 40 minutes.
      if (diffMinutes < 50 && !fu.reminder1hSent) {
        await LeadFollowUpModel.updateOne(
          { _id: fu._id, reminder1hSent: notTrue },
          { $set: { reminder1hSent: true } },
        ).exec();
        fu.reminder1hSent = true;
      }

      // Check 1-Hour window: triggers strictly between 50 and 60 minutes before scheduled time (exact 1 hour)
      if (diffMinutes <= 60 && diffMinutes >= 50 && !fu.reminder1hSent) {
        const claim = await LeadFollowUpModel.updateOne(
          { _id: fu._id, reminder1hSent: notTrue },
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
              clientPhone,
              visitAddress,
              leadId: fu.leadId,
              followUpId: fu._id,
              scheduledAt: dueAt,
            });
          }
          fu.reminder1hSent = true;
          followUpsProcessed++;
        }
      }

      // Check 30-Minutes window (between -15 and 30 minutes before - exact 30 min)
      if (diffMinutes <= 30 && diffMinutes >= -15 && !fu.reminder30mSent) {
        const claim = await LeadFollowUpModel.updateOne(
          { _id: fu._id, reminder30mSent: notTrue },
          { $set: { reminder30mSent: true, reminder1hSent: true } },
        ).exec();
        if (claim.modifiedCount > 0) {
          for (const uid of fuTargetUserIds) {
            await this.createNotification({
              userId: uid,
              type: 'FOLLOWUP_REMINDER_30M',
              title: `🚨 30-Min Reminder: Follow-up for ${clientName}`,
              body: `Follow-up call due in ~30 minutes (${timeDisplay}). Reason: ${fu.reason || 'Client Follow-up'}.`,
              clientName,
              clientPhone,
              visitAddress,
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
