import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  BellRing,
  CalendarCheck,
  Check,
  CheckCheck,
  Clock,
  ExternalLink,
  Volume2,
  X,
  AlertTriangle,
  Trash2,
  Phone,
  MessageSquare,
  MapPin,
  Smartphone,
  Share2,
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  clearAllNotifications,
  deleteNotification,
  markAllNotificationsRead,
  markNotificationRead,
  sendTestPush,
  sendTestReminder,
  type AppNotification,
} from '../lib/api';
import { playReminderChime } from '../lib/audio-chime';
import { useReminderManager } from '../features/notifications/use-reminder-manager';
import { Button } from './ui/button';
import { toast } from './ui/toast';

export function NotificationBell() {
  const [isOpen, setIsOpen] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const {
    notifications,
    unreadCount,
    permission,
    isPushSubscribed,
    isSubscribing,
    enablePush,
    isIOS,
    isStandalone,
  } = useReminderManager();

  // Close on Escape key press
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setIsOpen(false);
    }
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  const markReadMutation = useMutation({
    mutationFn: (id: string) => markNotificationRead(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => {
      toast.success('Marked as Read', 'All notifications marked as read.');
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const clearAllMutation = useMutation({
    mutationFn: clearAllNotifications,
    onSuccess: () => {
      toast.success('Cleared', 'All reminder notifications have been removed.');
      queryClient.setQueryData(['notifications'], { notifications: [], unreadCount: 0 });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: () => {
      toast.error('Failed to Clear', 'Could not remove notifications. Please try again.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteNotification(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const testReminderMutation = useMutation({
    mutationFn: (type: '1H' | '30M') => sendTestReminder(type),
    onSuccess: (_, type) => {
      playReminderChime(type);
      toast.info('Test Reminder Sent', `Triggered ${type} reminder with audio chime.`);
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const testPushMutation = useMutation({
    mutationFn: (type: '1H' | '30M') => sendTestPush(type),
    onSuccess: (data) => {
      toast.success(
        'Background Push Sent',
        `Dispatched push alert to ${data.sentCount} registered device(s). You will receive it even if LeadSphere is closed!`,
      );
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (err: any) => {
      toast.error('Push Failed', err?.message || 'Please enable background notifications first.');
    },
  });

  const handleAction = (item: AppNotification) => {
    void markReadMutation.mutateAsync(item.id);
    setIsOpen(false);
    if (item.type.startsWith('VISIT_')) {
      void navigate('/field-ops');
    } else {
      void navigate('/leads');
    }
  };

  // Extract phone number from clientPhone or parse from body text
  const extractPhone = (item: AppNotification): string | null => {
    if (item.clientPhone && item.clientPhone.trim().length >= 8) {
      return item.clientPhone.trim();
    }
    const match = item.body.match(/(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}|\b\d{10}\b/);
    return match ? match[0].trim() : null;
  };

  // Clean phone number for WhatsApp deep link
  const getCleanPhone = (rawPhone: string): string => {
    const digits = rawPhone.replace(/\D/g, '');
    if (digits.length === 10) return `91${digits}`;
    return digits;
  };

  return (
    <>
      {/* Bell Button (Desktop & Mobile Header) */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Notifications and Reminders"
        className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 transition-all hover:border-white/20 hover:bg-white/10 hover:text-white active:scale-95 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
      >
        {unreadCount > 0 ? (
          <BellRing className="h-4 w-4 text-amber-400 animate-pulse" />
        ) : (
          <Bell className="h-4 w-4" />
        )}

        {/* Live Unread Badge */}
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white shadow-lg shadow-red-500/50 animate-in zoom-in-50">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dimmed Backdrop & Slide-over Drawer (Portaled to document.body to avoid sidebar containment) */}
      {isOpen && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[9999] pointer-events-auto">
          {/* Dimmed Backdrop */}
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm transition-opacity animate-in fade-in duration-200"
            onClick={() => setIsOpen(false)}
          />

          {/* Slide-over Drawer (Spacious 440/480px on desktop, full width on mobile) */}
          <aside
            role="dialog"
            aria-label="Visit Reminders"
            className="fixed inset-y-0 right-0 z-10 flex w-full sm:w-[440px] md:w-[480px] max-w-full flex-col border-l border-white/15 bg-slate-950/98 shadow-2xl backdrop-blur-2xl animate-in slide-in-from-right duration-200 overflow-hidden"
          >
            {/* Header Tier 1: Title, Badge & Large Thumb-friendly Close Button */}
            <div className="border-b border-white/10 bg-slate-900/95 px-4 sm:px-5 py-3.5 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/20 text-sky-400 border border-sky-500/30 shadow-md">
                    <Bell className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-bold text-white truncate">
                        Visit Reminders
                      </h3>
                      {unreadCount > 0 && (
                        <span className="rounded-full bg-red-500/20 px-2 py-0.5 text-[10px] font-bold text-red-400 border border-red-500/30 shrink-0">
                          {unreadCount} new
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5 truncate">
                      1-Hour & 30-Min Alerts (Mobile & Laptop)
                    </p>
                  </div>
                </div>

                {/* Close Button */}
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white active:scale-95 transition"
                  aria-label="Close panel"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Header Tier 2: Actions row (Mark read / Clear all) */}
              <div className="mt-3 flex items-center justify-between gap-2 pt-2 border-t border-white/5">
                <span className="text-[11px] text-slate-400">
                  {notifications.length} {notifications.length === 1 ? 'alert' : 'alerts'} total
                </span>

                <div className="flex items-center gap-1.5 shrink-0">
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() => markAllMutation.mutate()}
                      disabled={markAllMutation.isPending}
                      title="Mark all as read"
                      className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white transition active:scale-95"
                    >
                      <CheckCheck className="h-3.5 w-3.5 text-emerald-400" />
                      <span className="text-[11px]">Mark Read</span>
                    </button>
                  )}
                  {notifications.length > 0 && (
                    <button
                      type="button"
                      onClick={() => clearAllMutation.mutate()}
                      disabled={clearAllMutation.isPending}
                      title="Clear all notifications"
                      className="flex items-center gap-1 rounded-lg border border-red-500/25 bg-red-500/10 px-2.5 py-1 text-xs font-semibold text-red-300 hover:bg-red-500/20 hover:border-red-500/40 hover:text-red-200 transition active:scale-95 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span className="text-[11px]">
                        {clearAllMutation.isPending ? 'Clearing...' : 'Clear All'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Background Push Permission Banner (Mobile & Laptop) */}
            {isIOS && !isStandalone ? (
              <div className="border-b border-purple-500/20 bg-purple-500/10 p-3.5 sm:px-5 sm:py-3 shrink-0">
                <div className="flex items-start gap-2.5 text-xs text-purple-200">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-purple-500/20 text-purple-400 mt-0.5">
                    <Share2 className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <p className="font-semibold text-purple-200 text-xs flex items-center gap-1.5">
                      <Smartphone className="h-3.5 w-3.5 text-purple-400" />
                      iPhone Background Alerts Setup
                    </p>
                    <p className="text-[11px] text-purple-300/80 leading-snug mt-1">
                      To get sound & vibration alerts on iPhone even when closed: Tap <strong>Share</strong> (box with arrow) in Safari, then tap <strong>Add to Home Screen</strong>.
                    </p>
                  </div>
                </div>
              </div>
            ) : (!isPushSubscribed || permission !== 'granted') ? (
              <div className="border-b border-sky-500/20 bg-sky-500/10 p-3.5 sm:px-5 sm:py-3 shrink-0">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                  <div className="flex items-start gap-2.5 text-sky-200">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-500/20 text-sky-400 mt-0.5">
                      <BellRing className="h-3.5 w-3.5 animate-pulse" />
                    </div>
                    <div>
                      <p className="font-semibold text-sky-200 text-xs">Background Push Alerts (Universal Mobile & Laptop)</p>
                      <p className="text-[11px] text-sky-300/80 leading-snug mt-0.5">
                        Get sound & vibration alerts on your Android phone, iPhone, and laptop even when closed.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isSubscribing}
                    onClick={() => void enablePush()}
                    className="w-full sm:w-auto shrink-0 rounded-xl bg-sky-500 px-3.5 py-2 sm:py-1.5 text-xs font-bold text-slate-950 hover:bg-sky-400 active:scale-98 transition shadow disabled:opacity-50 text-center"
                  >
                    {isSubscribing ? 'Enabling...' : 'Enable Alerts'}
                  </button>
                </div>
              </div>
            ) : null}

            {/* Audio & Alert Test Bar (Spacious wrap layout) */}
            <div className="border-b border-white/10 bg-white/[0.02] px-4 sm:px-5 py-2.5 flex items-center justify-between text-xs text-slate-400 shrink-0 gap-2">
              <span className="flex items-center gap-1.5 text-xs font-medium text-slate-300 shrink-0">
                <Volume2 className="h-3.5 w-3.5 text-sky-400" /> Test:
              </span>
              <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                <button
                  type="button"
                  onClick={() => testReminderMutation.mutate('1H')}
                  disabled={testReminderMutation.isPending}
                  title="Test 1-Hour chime and in-app banner"
                  className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 text-xs font-medium text-sky-300 hover:bg-sky-500/20 active:scale-95 transition flex items-center gap-1 shrink-0"
                >
                  <Clock className="h-3.5 w-3.5" />
                  <span>1-Hr</span>
                </button>
                <button
                  type="button"
                  onClick={() => testReminderMutation.mutate('30M')}
                  disabled={testReminderMutation.isPending}
                  title="Test 30-Min chime and in-app banner"
                  className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-300 hover:bg-amber-500/20 active:scale-95 transition flex items-center gap-1 shrink-0"
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>30-Min</span>
                </button>
                <button
                  type="button"
                  onClick={() => testPushMutation.mutate('1H')}
                  disabled={testPushMutation.isPending}
                  title="Send real background push notification to your OS/phone"
                  className="rounded-lg border border-purple-500/30 bg-purple-500/10 px-2.5 py-1 text-xs font-medium text-purple-300 hover:bg-purple-500/20 active:scale-95 transition flex items-center gap-1 shrink-0"
                >
                  <BellRing className="h-3.5 w-3.5" />
                  <span>{testPushMutation.isPending ? 'Sending...' : 'Push Alert'}</span>
                </button>
              </div>
            </div>

            {/* Notifications List (Smooth Mobile Touch Scroll with Safe-Area Padding) */}
            <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3 [scrollbar-width:thin] [scrollbar-color:rgba(255,255,255,0.15)_transparent] pb-[max(2rem,env(safe-area-inset-bottom))]">
              {notifications.length === 0 ? (
                <div className="py-20 text-center">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-sky-500/10 border border-sky-500/20 text-sky-400 mb-4 shadow-lg shadow-sky-950/30">
                    <CalendarCheck className="h-8 w-8" />
                  </div>
                  <p className="text-base font-bold text-white">All Caught Up!</p>
                  <p className="text-xs text-slate-400 mt-1.5 max-w-[300px] mx-auto leading-relaxed">
                    Scheduled visits and follow-ups will alert you here 1 hour and 30 minutes in advance on both laptop and mobile.
                  </p>
                  <div className="mt-5 flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => testReminderMutation.mutate('1H')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 py-1.5 text-xs font-medium text-sky-300 hover:bg-sky-500/20 active:scale-95 transition"
                    >
                      <Clock className="h-3.5 w-3.5" />
                      <span>Test 1-Hour</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => testReminderMutation.mutate('30M')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-500/20 active:scale-95 transition"
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                      <span>Test 30-Min</span>
                    </button>
                  </div>
                </div>
              ) : (
                notifications.map((item) => {
                  const is30m = item.type === 'VISIT_REMINDER_30M' || item.type === 'FOLLOWUP_REMINDER_30M';
                  const phone = extractPhone(item);
                  const cleanPhone = phone ? getCleanPhone(phone) : null;
                  const address = item.visitAddress;

                  return (
                    <div
                      key={item.id}
                      className={`rounded-2xl p-3.5 sm:p-4 transition-all ${
                        !item.isRead
                          ? is30m
                            ? 'bg-amber-500/[0.08] border border-amber-500/30 shadow-lg shadow-amber-950/20 ring-1 ring-amber-500/20'
                            : 'bg-sky-500/[0.08] border border-sky-500/30 shadow-lg shadow-sky-950/20 ring-1 ring-sky-500/20'
                          : 'bg-white/[0.02] border border-white/5 opacity-75 hover:opacity-100'
                      }`}
                    >
                      {/* Top Row: Urgency Pill, Client Name & Action Icons */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap min-w-0">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                              is30m
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse'
                                : 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                            }`}
                          >
                            {is30m ? <AlertTriangle className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                            {is30m ? '30-Min Urgent' : '1-Hour Reminder'}
                          </span>
                          {item.clientName && (
                            <span className="text-xs font-semibold text-slate-200 truncate">
                              {item.clientName}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {!item.isRead && (
                            <button
                              type="button"
                              onClick={() => markReadMutation.mutate(item.id)}
                              title="Mark as read"
                              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white active:scale-90 transition"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => deleteMutation.mutate(item.id)}
                            disabled={deleteMutation.isPending}
                            title="Remove notification"
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-red-500/20 hover:text-red-300 active:scale-90 transition"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Title */}
                      <p className="mt-2 text-xs sm:text-sm font-semibold text-white leading-snug">
                        {item.title}
                      </p>

                      {/* Message Body */}
                      <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                        {item.body}
                      </p>

                      {/* Address snippet if available */}
                      {address && (
                        <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-400">
                          <MapPin className="h-3 w-3 shrink-0 text-rose-400" />
                          <span className="truncate">{address}</span>
                        </div>
                      )}

                      {/* 1-Tap Mobile Actions Bar (WhatsApp, Call, Maps) */}
                      {(cleanPhone || address) && (
                        <div className="mt-3 flex items-center gap-2 flex-wrap pt-2.5 border-t border-white/5">
                          {cleanPhone && (
                            <>
                              {/* Free 1-Tap WhatsApp */}
                              <a
                                href={`https://wa.me/${cleanPhone}?text=${encodeURIComponent(
                                  `Hello ${item.clientName || 'Sir/Madam'}, I am heading over for our scheduled meeting.`,
                                )}`}
                                target="_blank"
                                rel="noreferrer"
                                className="flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 active:scale-95 transition shadow-sm"
                              >
                                <MessageSquare className="h-3.5 w-3.5 text-emerald-400" />
                                <span>WhatsApp</span>
                              </a>

                              {/* Direct Phone Call */}
                              <a
                                href={`tel:${cleanPhone}`}
                                className="flex items-center gap-1.5 rounded-xl border border-sky-500/30 bg-sky-500/10 px-2.5 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/20 active:scale-95 transition shadow-sm"
                              >
                                <Phone className="h-3.5 w-3.5 text-sky-400" />
                                <span>Call</span>
                              </a>
                            </>
                          )}

                          {/* Direct Google Maps Navigation */}
                          {address && (
                            <a
                              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`}
                              target="_blank"
                              rel="noreferrer"
                              className="flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 active:scale-95 transition shadow-sm"
                            >
                              <MapPin className="h-3.5 w-3.5 text-rose-400" />
                              <span>Navigate</span>
                            </a>
                          )}
                        </div>
                      )}

                      {/* Scheduled Time & Navigation Deep Link */}
                      <div className="mt-3 flex items-center justify-between gap-2 pt-2 border-t border-white/5">
                        <span className="text-[10px] text-slate-400">
                          Scheduled:{' '}
                          {new Date(item.scheduledAt || item.createdAt).toLocaleTimeString([], {
                            hour: 'numeric',
                            minute: '2-digit',
                          })}
                        </span>

                        <Button
                          size="sm"
                          variant={is30m ? 'primary' : 'outline'}
                          onClick={() => handleAction(item)}
                          className={`h-8 sm:h-7 text-xs px-3.5 gap-1.5 rounded-xl font-semibold active:scale-95 transition ${
                            is30m
                              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md shadow-amber-500/20'
                              : 'border-white/20 text-slate-200 hover:text-white hover:bg-white/10'
                          }`}
                        >
                          <span>{is30m ? 'Start Visit Now' : 'View Visit'}</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        </div>,
        document.body,
      )}
    </>
  );
}
