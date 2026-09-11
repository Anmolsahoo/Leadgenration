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
  Info,
  Trash2,
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  clearAllNotifications,
  deleteNotification,
  markAllNotificationsRead,
  markNotificationRead,
  sendTestReminder,
} from '../lib/api';
import { playReminderChime } from '../lib/audio-chime';
import { useReminderManager } from '../features/notifications/use-reminder-manager';
import { Button } from './ui/button';
import { toast } from './ui/toast';

export function NotificationBell() {
  const [isOpen, setIsOpen] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { notifications, unreadCount, permission, requestPermission } = useReminderManager();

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

  const handleAction = (item: typeof notifications[0]) => {
    void markReadMutation.mutateAsync(item.id);
    setIsOpen(false);
    if (item.type.startsWith('VISIT_')) {
      navigate('/field-ops');
    } else {
      navigate('/leads');
    }
  };

  return (
    <>
      {/* Bell Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Notifications and Reminders"
        className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 transition-all hover:border-white/20 hover:bg-white/10 hover:text-white focus:outline-none focus:ring-2 focus:ring-sky-500/40"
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

      {/* Dimmed Backdrop (Fixed over whole screen) */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm transition-opacity animate-in fade-in duration-200"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Slide-over Drawer (Fixed right edge, guaranteed visible, never clipped) */}
      {isOpen && (
        <aside
          role="dialog"
          aria-label="Visit Reminders"
          className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-white/15 bg-slate-950/98 shadow-2xl backdrop-blur-2xl animate-in slide-in-from-right duration-200 overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-4 bg-slate-900/90 shrink-0">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/20 text-sky-400 border border-sky-500/30">
                <Bell className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  Visit Reminders
                  {unreadCount > 0 && (
                    <span className="rounded-full bg-red-500/20 px-2 py-0.5 text-[10px] font-bold text-red-400 border border-red-500/30">
                      {unreadCount} new
                    </span>
                  )}
                </h3>
                <p className="text-[11px] text-slate-400">1-Hour & 30-Min Alerts (Laptop & Mobile)</p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => markAllMutation.mutate()}
                  disabled={markAllMutation.isPending}
                  title="Mark all as read"
                  className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-400 hover:bg-white/10 hover:text-white transition"
                >
                  <CheckCheck className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="hidden sm:inline">Mark read</span>
                </button>
              )}
              {notifications.length > 0 && (
                <button
                  type="button"
                  onClick={() => clearAllMutation.mutate()}
                  disabled={clearAllMutation.isPending}
                  title="Clear all notifications"
                  className="flex items-center gap-1 rounded-lg border border-red-500/20 bg-red-500/10 px-2.5 py-1 text-xs font-semibold text-red-300 hover:bg-red-500/20 hover:border-red-500/40 hover:text-red-200 transition disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{clearAllMutation.isPending ? 'Clearing...' : 'Clear All'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition"
                aria-label="Close panel"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Browser Permission Banner (if not yet granted) */}
          {permission !== 'granted' && (
            <div className="border-b border-amber-500/20 bg-amber-500/10 px-5 py-3 flex items-center justify-between gap-3 text-xs shrink-0">
              <div className="flex items-center gap-2 text-amber-200">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
                <span className="text-[11px] leading-tight">
                  Enable desktop & mobile notifications to receive alerts when working in other tabs.
                </span>
              </div>
              <button
                type="button"
                onClick={() => void requestPermission()}
                className="shrink-0 rounded-lg bg-amber-500 px-3 py-1 text-xs font-bold text-slate-950 hover:bg-amber-400 transition shadow"
              >
                Enable
              </button>
            </div>
          )}

          {/* Audio & Alert Test Bar */}
          <div className="border-b border-white/10 bg-white/[0.02] px-5 py-2.5 flex items-center justify-between text-xs text-slate-400 shrink-0">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
              <Volume2 className="h-3.5 w-3.5 text-sky-400" /> Test Alerts:
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => testReminderMutation.mutate('1H')}
                disabled={testReminderMutation.isPending}
                className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 text-[11px] font-medium text-sky-300 hover:bg-sky-500/20 transition flex items-center gap-1"
              >
                <Clock className="h-3 w-3" />
                <span>Test 1-Hr</span>
              </button>
              <button
                type="button"
                onClick={() => testReminderMutation.mutate('30M')}
                disabled={testReminderMutation.isPending}
                className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-300 hover:bg-amber-500/20 transition flex items-center gap-1"
              >
                <AlertTriangle className="h-3 w-3" />
                <span>Test 30-Min</span>
              </button>
            </div>
          </div>

          {/* Notifications List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 [scrollbar-width:thin] [scrollbar-color:rgba(255,255,255,0.15)_transparent]">
            {notifications.length === 0 ? (
              <div className="py-16 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white/5 border border-white/10 text-slate-500 mb-3">
                  <CalendarCheck className="h-7 w-7" />
                </div>
                <p className="text-sm font-semibold text-slate-300">All Caught Up!</p>
                <p className="text-xs text-slate-500 mt-1 max-w-[280px] mx-auto leading-relaxed">
                  Scheduled visits and follow-ups will alert you here 1 hour and 30 minutes in advance on both laptop and phone.
                </p>
              </div>
            ) : (
              notifications.map((item) => {
                const is30m = item.type === 'VISIT_REMINDER_30M' || item.type === 'FOLLOWUP_REMINDER_30M';
                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl p-4 transition-all ${
                      !item.isRead
                        ? is30m
                          ? 'bg-amber-500/[0.08] border border-amber-500/30 shadow-lg shadow-amber-950/20'
                          : 'bg-sky-500/[0.08] border border-sky-500/30 shadow-lg shadow-sky-950/20'
                        : 'bg-white/[0.02] border border-white/5 opacity-70 hover:opacity-100'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                            is30m
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse'
                              : 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                          }`}
                        >
                          <Clock className="h-3 w-3" />
                          {is30m ? '30 Min Reminder' : '1 Hour Reminder'}
                        </span>
                        {item.clientName && (
                          <span className="text-xs font-semibold text-slate-200">
                            {item.clientName}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        {!item.isRead && (
                          <button
                            type="button"
                            onClick={() => markReadMutation.mutate(item.id)}
                            title="Mark as read"
                            className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white transition"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => deleteMutation.mutate(item.id)}
                          disabled={deleteMutation.isPending}
                          title="Remove notification"
                          className="rounded-lg p-1 text-slate-400 hover:bg-red-500/20 hover:text-red-300 transition"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className="mt-2 text-xs font-semibold text-white leading-snug">
                      {item.title}
                    </p>
                    <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                      {item.body}
                    </p>

                    <div className="mt-3 flex items-center justify-between gap-3 pt-2.5 border-t border-white/5">
                      <span className="text-[10px] text-slate-500 flex items-center gap-1">
                        <Info className="h-3 w-3" />
                        {new Date(item.createdAt).toLocaleTimeString([], {
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </span>

                      <Button
                        size="sm"
                        variant={is30m ? 'primary' : 'outline'}
                        onClick={() => handleAction(item)}
                        className={`h-7 text-xs px-3 gap-1.5 rounded-xl font-semibold transition ${
                          is30m
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md shadow-amber-500/20'
                            : 'border-white/20 text-slate-200 hover:text-white hover:bg-white/10'
                        }`}
                      >
                        <span>{is30m ? 'Start Visit Now' : 'View Visit'}</span>
                        <ExternalLink className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </aside>
      )}
    </>
  );
}
