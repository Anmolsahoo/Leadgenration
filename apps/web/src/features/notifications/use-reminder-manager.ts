import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { getNotifications } from '../../lib/api';
import { playReminderChime } from '../../lib/audio-chime';
import {
  getBrowserNotificationPermission,
  requestBrowserNotificationPermission,
  showBrowserNotification,
} from '../../lib/browser-notifications';
import { toast } from '../../components/ui/toast';

const ALERTED_STORAGE_KEY = 'leadsphere_alerted_reminder_ids';

function getAlertedIds(): Set<string> {
  try {
    const raw = sessionStorage.getItem(ALERTED_STORAGE_KEY);
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    return new Set();
  }
}

function saveAlertedId(id: string): void {
  try {
    const set = getAlertedIds();
    set.add(id);
    sessionStorage.setItem(ALERTED_STORAGE_KEY, JSON.stringify(Array.from(set).slice(-100)));
  } catch {
    // Non-blocking
  }
}

export function useReminderManager() {
  const alertedIdsRef = useRef<Set<string>>(getAlertedIds());

  // Poll notifications every 20 seconds
  const notificationsQuery = useQuery({
    queryKey: ['notifications'],
    queryFn: getNotifications,
    refetchInterval: 20_000,
    staleTime: 10_000,
  });

  const notifications = notificationsQuery.data?.notifications ?? [];
  const unreadCount = notificationsQuery.data?.unreadCount ?? 0;

  useEffect(() => {
    if (!notifications || notifications.length === 0) return;

    for (const notif of notifications) {
      if (notif.isRead) continue;
      if (alertedIdsRef.current.has(notif.id)) continue;

      // Mark as locally alerted
      alertedIdsRef.current.add(notif.id);
      saveAlertedId(notif.id);

      const is30m = notif.type === 'VISIT_REMINDER_30M' || notif.type === 'FOLLOWUP_REMINDER_30M';
      const is1h = notif.type === 'VISIT_REMINDER_1H' || notif.type === 'FOLLOWUP_REMINDER_1H';

      if (is30m || is1h) {
        // 1. Play Audio Chime & Mobile Vibration
        playReminderChime(is30m ? '30M' : '1H');

        // 2. Native OS Browser Notification (Desktop & Mobile)
        showBrowserNotification(notif.title, {
          body: notif.body,
          onClickUrl: '/field-ops',
        });

        // 3. In-App Toast
        if (is30m) {
          toast.error(notif.title, notif.body);
        } else {
          toast.info(notif.title, notif.body);
        }
      }
    }
  }, [notifications]);

  const requestPermission = async () => {
    const perm = await requestBrowserNotificationPermission();
    if (perm === 'granted') {
      toast.success('Reminders Enabled', 'You will now receive visit alerts on your laptop and phone.');
    }
    return perm;
  };

  return {
    notifications,
    unreadCount,
    permission: getBrowserNotificationPermission(),
    requestPermission,
    refetch: notificationsQuery.refetch,
  };
}
