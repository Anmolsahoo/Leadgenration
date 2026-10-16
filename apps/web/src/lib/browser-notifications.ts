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
): void {
  if (!isBrowserNotificationSupported() || Notification.permission !== 'granted') {
    return;
  }

  const notificationOptions: NotificationOptions = {
    icon: '/brand/apple-touch-icon.png',
    badge: '/brand/favicon-32.png',
    tag: options?.tag || `notif-${Date.now()}`,
    requireInteraction: options?.requireInteraction ?? true,
    data: {
      url: options?.onClickUrl || '/field-ops',
    },
    ...options,
  };

  // 1. Android Chrome & PWA: Must use ServiceWorkerRegistration.showNotification()
  // Calling `new Notification()` on Android mobile Chrome throws "Illegal constructor".
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    navigator.serviceWorker.ready
      .then((reg) => {
        return reg.showNotification(title, notificationOptions);
      })
      .catch((err) => {
        console.warn('[BrowserNotification] SW showNotification failed, trying fallback:', err);
        fallbackToDesktopNotification(title, notificationOptions, options?.onClickUrl);
      });
    return;
  }

  // 2. Desktop fallback (Windows/Mac non-SW)
  fallbackToDesktopNotification(title, notificationOptions, options?.onClickUrl);
}

function fallbackToDesktopNotification(
  title: string,
  options: NotificationOptions,
  onClickUrl?: string,
): void {
  try {
    const notif = new Notification(title, options);
    notif.onclick = (event) => {
      event.preventDefault();
      window.focus();
      if (onClickUrl) {
        window.location.href = onClickUrl;
      }
      notif.close();
    };
  } catch (err) {
    console.warn('[BrowserNotification] Desktop notification failed:', err);
  }
}

// Flashes browser tab title when an urgent or upcoming reminder arrives
let titleInterval: ReturnType<typeof setInterval> | null = null;
let originalTitle = typeof document !== 'undefined' ? document.title : 'LeadSphere';

export function flashTabTitle(text: string): void {
  if (typeof document === 'undefined') return;
  if (!originalTitle || originalTitle.includes('⏰') || originalTitle.includes('🚨')) {
    originalTitle = 'LeadSphere — Find Local Businesses';
  }
  if (titleInterval) {
    clearInterval(titleInterval);
    titleInterval = null;
  }

  let toggle = false;
  titleInterval = setInterval(() => {
    document.title = toggle ? text : originalTitle;
    toggle = !toggle;
  }, 1000);

  const stop = () => {
    if (titleInterval) {
      clearInterval(titleInterval);
      titleInterval = null;
    }
    document.title = originalTitle;
    window.removeEventListener('focus', stop);
    document.removeEventListener('visibilitychange', stop);
  };

  window.addEventListener('focus', stop);
  document.addEventListener('visibilitychange', stop);
}
