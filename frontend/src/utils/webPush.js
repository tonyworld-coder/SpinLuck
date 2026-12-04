import api from "../api/axios";

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) {
    output[i] = raw.charCodeAt(i);
  }
  return output;
}

async function resolveVapidPublicKey() {
  const fromEnv = import.meta.env.VITE_VAPID_PUBLIC_KEY;
  if (fromEnv) return fromEnv;

  const res = await api.get("/push/vapid-public-key");
  if (!res.data?.enabled || !res.data?.public_key) {
    return null;
  }
  return res.data.public_key;
}

/** Register this browser for Web Push (call after Notification.permission === 'granted'). */
export async function syncWebPushSubscription() {
  if (!localStorage.getItem("token")) return false;
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return false;
  if (Notification.permission !== "granted") return false;

  try {
    const vapidPublicKey = await resolveVapidPublicKey();
    if (!vapidPublicKey) return false;

    const registration = await navigator.serviceWorker.ready;

    let subscription = await registration.pushManager.getSubscription();

    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });
    }

    const json = subscription.toJSON();
    await api.post("/push/subscriptions", {
      endpoint: json.endpoint,
      keys: json.keys,
      contentEncoding: subscription.contentEncoding ?? "aesgcm",
    });

    return true;
  } catch (err) {
    console.warn("Web push subscription failed:", err);
    return false;
  }
}

export async function removeWebPushSubscriptions() {
  if (!localStorage.getItem("token")) return;
  try {
    await api.delete("/push/subscriptions");
  } catch {
    // ignore
  }
  try {
    const registration = await navigator.serviceWorker?.ready;
    const sub = await registration?.pushManager?.getSubscription();
    await sub?.unsubscribe();
  } catch {
    // ignore
  }
}

export async function requestNotificationPermissionAndSubscribe() {
  if (!("Notification" in window)) return false;

  let permission = Notification.permission;
  if (permission === "default") {
    permission = await Notification.requestPermission();
  }

  if (permission !== "granted") return false;

  if (import.meta.env.DEV && "serviceWorker" in navigator) {
    try {
      await navigator.serviceWorker.register("/sw.js");
    } catch {
      // dev may not serve sw
    }
  }

  return syncWebPushSubscription();
}
