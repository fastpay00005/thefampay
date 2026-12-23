import { apiService } from '../services/apiService';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isWebPushSupported() {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export async function subscribeToWebPush({ role = 'ADMIN', userId = '', requestPermission = false } = {}) {
  if (!isWebPushSupported()) {
    return { success: false, reason: 'unsupported' };
  }

  let permission = Notification.permission;
  if (permission === 'default' && requestPermission) {
    permission = await Notification.requestPermission();
  }
  if (permission !== 'granted') {
    return { success: false, reason: permission };
  }

  try {
    const keyRes = await apiService.getVapidPublicKey();
    if (!keyRes?.success || !keyRes.publicKey) {
      return { success: false, reason: 'missing_vapid' };
    }

    await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
    const registration = await navigator.serviceWorker.ready;
    const expectedKey = urlBase64ToUint8Array(keyRes.publicKey);
    let subscription = await registration.pushManager.getSubscription();

    if (subscription?.options?.applicationServerKey) {
      const currentKey = new Uint8Array(subscription.options.applicationServerKey);
      const mismatch =
        currentKey.length !== expectedKey.length ||
        currentKey.some((byte, idx) => byte !== expectedKey[idx]);
      if (mismatch) {
        await subscription.unsubscribe().catch(() => {});
        subscription = null;
      }
    }

    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: expectedKey,
      });
    }

    const saveRes = await apiService.subscribePush({
      role,
      userId,
      subscription: subscription.toJSON ? subscription.toJSON() : subscription,
    });
    return { success: Boolean(saveRes?.success), subscription };
  } catch (err) {
    console.warn('WebPush subscribe error:', err);
    return { success: false, reason: err?.message || 'subscribe_failed' };
  }
}

