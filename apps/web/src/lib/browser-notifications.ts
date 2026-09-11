// Native browser OS notifications for Laptop (Windows/Mac) & Mobile (Android/iOS PWA)

export function isBrowserNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getBrowserNotificationPermission(): NotificationPermission {
  if (!isBrowserNotificationSupported()) return 'denied';
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission> {
  if (!isBrowserNotificationSupported()) return 'denied';
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch (err) {
    console.warn('[BrowserNotification] Error requesting permission:', err);
    return 'denied';
  }
}

export function showBrowserNotification(
  title: string,
  options?: NotificationOptions & { onClickUrl?: string },
): Notification | null {
  if (!isBrowserNotificationSupported() || Notification.permission !== 'granted') {
    return null;
  }

  try {
    const notif = new Notification(title, {
      icon: '/favicon.ico',
      badge: '/favicon.ico',
      tag: options?.tag || `notif-${Date.now()}`,
      requireInteraction: options?.requireInteraction ?? true,
      ...options,
    });

    notif.onclick = (event) => {
      event.preventDefault();
      window.focus();
      if (options?.onClickUrl) {
        window.location.href = options.onClickUrl;
      }
      notif.close();
    };

    return notif;
  } catch (err) {
    console.warn('[BrowserNotification] Could not display native notification:', err);
    return null;
  }
}
