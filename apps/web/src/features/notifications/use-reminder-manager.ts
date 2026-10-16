import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { getNotifications } from '../../lib/api';
import { playReminderChime } from '../../lib/audio-chime';
import {
  getBrowserNotificationPermission,
  showBrowserNotification,
  flashTabTitle,
} from '../../lib/browser-notifications';
import {
  isPushSupported,
  registerServiceWorker,
  getExistingPushSubscription,
  subscribeUserToPush,
  unsubscribeUserFromPush,
  isIOS,
  isStandalone,
} from '../../lib/push-subscription';
import { toast } from '../../components/ui/toast';
import { useCurrentUser } from '../auth/auth-hooks';

const ALERTED_STORAGE_KEY = 'leadsphere_alerted_reminder_ids';

function getAlertedIds(): Set<string> {
  try {
    const raw = localStorage.getItem(ALERTED_STORAGE_KEY) || sessionStorage.getItem(ALERTED_STORAGE_KEY);
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    return new Set();
  }
}

function saveAlertedId(id: string): void {
  try {
    const set = getAlertedIds();
    set.add(id);
    const serialized = JSON.stringify(Array.from(set).slice(-100));
    try {
      localStorage.setItem(ALERTED_STORAGE_KEY, serialized);
    } catch {
      // Ignored: storage quota or private mode restriction
    }
    try {
      sessionStorage.setItem(ALERTED_STORAGE_KEY, serialized);
    } catch {
      // Ignored: storage quota or private mode restriction
    }
  } catch {
    // Non-blocking
  }
}

export function useReminderManager() {
  const { data: user } = useCurrentUser();
  const alertedIdsRef = useRef<Set<string>>(getAlertedIds());
  const [isPushSubscribed, setIsPushSubscribed] = useState<boolean>(false);
  const [isSubscribing, setIsSubscribing] = useState<boolean>(false);

  // Poll notifications every 15 seconds while open; instant refresh on window focus/tab return
  const notificationsQuery = useQuery({
    queryKey: ['notifications'],
    queryFn: getNotifications,
    enabled: Boolean(user),
    retry: false,
    refetchInterval: user ? 15_000 : false,
    staleTime: 8_000,
  });

  const notifications = notificationsQuery.data?.notifications ?? [];
  const unreadCount = notificationsQuery.data?.unreadCount ?? 0;

  // Instant refresh when user returns to tab or unlocks phone
  useEffect(() => {
    if (!user) return;
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void notificationsQuery.refetch();
      }
    };
    window.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', onVisibilityChange);
    return () => {
      window.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', onVisibilityChange);
    };
  }, [user, notificationsQuery]);

  // Initialize service worker and check existing push subscription on mount
  useEffect(() => {
    void registerServiceWorker();
    void getExistingPushSubscription().then((sub) => {
      setIsPushSubscribed(Boolean(sub));
    });
  }, []);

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

        // 2. Native OS Browser Notification (Android Chrome SW / Windows / Mac / iOS PWA)
        showBrowserNotification(notif.title, {
          body: notif.body,
          onClickUrl: '/field-ops',
        });

        // 3. Flash browser tab title so user notices in other laptop tabs
        flashTabTitle(is30m ? '🚨 VISIT IN 30 MIN!' : '⏰ VISIT IN 1 HOUR!');

        // 4. In-App Toast
        if (is30m) {
          toast.error(notif.title, notif.body);
        } else {
          toast.info(notif.title, notif.body);
        }
      }
    }
  }, [notifications]);

  const enablePush = async () => {
    setIsSubscribing(true);
    try {
      const res = await subscribeUserToPush();
      if (res.success) {
        setIsPushSubscribed(true);
        toast.success('Offline Push Enabled', 'You will receive reminders even when LeadSphere is closed.');
        return 'granted';
      } else {
        toast.error('Push Setup Failed', res.reason || 'Could not enable push.');
        return 'denied';
      }
    } finally {
      setIsSubscribing(false);
    }
  };

  const disablePush = async () => {
    const success = await unsubscribeUserFromPush();
    if (success) {
      setIsPushSubscribed(false);
      toast.info('Push Disabled', 'Background push reminders turned off.');
    }
  };

  return {
    notifications,
    unreadCount,
    permission: getBrowserNotificationPermission(),
    isPushSupported: isPushSupported(),
    isIOS: isIOS(),
    isStandalone: isStandalone(),
    isPushSubscribed,
    isSubscribing,
    enablePush,
    disablePush,
    requestPermission: enablePush,
    refetch: notificationsQuery.refetch,
  };
}
