// LeadSphere Background Service Worker for Web Push Reminders
// Operates in background even when the browser tab and application are CLOSED.

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = {
      title: '⏰ LeadSphere Reminder',
      body: event.data ? event.data.text() : 'You have an upcoming appointment scheduled.',
    };
  }

  const title = data.title || '⏰ LeadSphere Reminder';
  const options = {
    body: data.body || 'You have an upcoming appointment.',
    icon: data.icon || '/favicon.ico',
    badge: data.badge || '/favicon.ico',
    tag: data.tag || `leadsphere-reminder-${Date.now()}`,
    vibrate: data.vibrate || [200, 100, 200, 100, 200],
    requireInteraction: true,
    data: {
      url: (data.data && data.data.url) ? data.data.url : '/field-ops',
      timestamp: Date.now(),
      ...data.data,
    },
    actions: [
      { action: 'open', title: 'Open LeadSphere' },
      { action: 'close', title: 'Dismiss' },
    ],
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'close') {
    return;
  }

  const targetUrl = (event.notification.data && event.notification.data.url)
    ? event.notification.data.url
    : '/field-ops';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      // Check if there is already a window/tab open with LeadSphere
      for (const client of windowClients) {
        if ('focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      // If no window is open, open a new window
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
