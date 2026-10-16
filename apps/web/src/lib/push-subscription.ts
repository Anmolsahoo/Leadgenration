import { getVapidPublicKey, subscribeToPush, unsubscribeFromPush } from './api';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function isIOS(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches) ||
    (typeof navigator !== 'undefined' && (navigator as any).standalone === true)
  );
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!isPushSupported()) return null;
  try {
    const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    await navigator.serviceWorker.ready;
    return registration;
  } catch (err) {
    console.warn('[PushSubscription] Service Worker registration failed:', err);
    return null;
  }
}

export async function getExistingPushSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported()) return null;
  try {
    const registration = await navigator.serviceWorker.ready;
    return await registration.pushManager.getSubscription();
  } catch {
    return null;
  }
}

export async function subscribeUserToPush(): Promise<{ success: boolean; reason?: string }> {
  if (!isPushSupported()) {
    if (isIOS() && !isStandalone()) {
      return {
        success: false,
        reason: 'On iPhone: Tap Share -> "Add to Home Screen", then open LeadSphere from your Home Screen to enable alerts.',
      };
    }
    return { success: false, reason: 'Push notifications are not supported by this browser.' };
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return { success: false, reason: 'Notification permission was denied.' };
  }

  try {
    const registration = await registerServiceWorker();
    if (!registration) {
      return { success: false, reason: 'Could not register background service worker.' };
    }

    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      const publicKey = await getVapidPublicKey();
      const applicationServerKey = urlBase64ToUint8Array(publicKey) as unknown as BufferSource;
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey,
      });
    }

    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const deviceType = isMobile ? 'mobile' : 'desktop';

    await subscribeToPush(subscription.toJSON(), deviceType);
    return { success: true };
  } catch (err: any) {
    console.warn('[PushSubscription] Subscription error:', err);
    return { success: false, reason: err?.message || 'Failed to subscribe to push notifications.' };
  }
}

export async function unsubscribeUserFromPush(): Promise<boolean> {
  if (!isPushSupported()) return false;
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (!subscription) return true;

    await unsubscribeFromPush(subscription.endpoint);
    await subscription.unsubscribe();
    return true;
  } catch (err) {
    console.warn('[PushSubscription] Unsubscribe error:', err);
    return false;
  }
}
