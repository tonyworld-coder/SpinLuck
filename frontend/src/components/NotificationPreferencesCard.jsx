import { useCallback, useEffect, useState } from "react";
import { Bell, Mail, Smartphone } from "lucide-react";
import { useToast } from "../context/ToastContext";
import {
  requestNotificationPermissionAndSubscribe,
  syncWebPushSubscription,
} from "../utils/webPush";
import { PUSH_PROMPT_DISMISS_KEY } from "../utils/sessionUx";

function pushStatusLabel() {
  if (typeof Notification === "undefined") {
    return { text: "Not supported in this browser", tone: "muted" };
  }
  if (Notification.permission === "granted") {
    return { text: "On — alerts on this device", tone: "ok" };
  }
  if (Notification.permission === "denied") {
    return { text: "Blocked — enable in browser site settings", tone: "warn" };
  }
  return { text: "Off — tap Enable below", tone: "muted" };
}

export default function NotificationPreferencesCard({ highlightPush = false }) {
  const { showToast } = useToast();
  const [pushBusy, setPushBusy] = useState(false);
  const [pushState, setPushState] = useState(() => pushStatusLabel());

  const refreshPushState = useCallback(() => {
    setPushState(pushStatusLabel());
  }, []);

  useEffect(() => {
    refreshPushState();
    document.addEventListener("visibilitychange", refreshPushState);
    return () => document.removeEventListener("visibilitychange", refreshPushState);
  }, [refreshPushState]);

  const enablePush = async () => {
    setPushBusy(true);
    try {
      const ok = await requestNotificationPermissionAndSubscribe();
      if (ok) {
        localStorage.removeItem(PUSH_PROMPT_DISMISS_KEY);
        showToast("Browser notifications enabled.");
      } else if (typeof Notification !== "undefined" && Notification.permission === "denied") {
        showToast("Notifications are blocked in your browser settings for this site.", "error");
      } else {
        showToast("Could not enable notifications. Try again or check browser settings.", "error");
      }
    } finally {
      setPushBusy(false);
      refreshPushState();
    }
  };

  const syncPush = async () => {
    setPushBusy(true);
    try {
      const ok = await syncWebPushSubscription();
      showToast(
        ok ? "This device is registered for alerts." : "Could not refresh push registration.",
        ok ? "success" : "error",
      );
    } finally {
      setPushBusy(false);
      refreshPushState();
    }
  };

  const toneClass =
    pushState.tone === "ok"
      ? "text-emerald-600 dark:text-emerald-400"
      : pushState.tone === "warn"
        ? "text-amber-600 dark:text-amber-400"
        : "text-gray-500 dark:text-slate-400";

  return (
    <div
      id="notification-preferences"
      className={`mb-4 rounded-xl border p-4 ${highlightPush ? "ring-2 ring-indigo-500 ring-offset-2" : ""}`}
      style={{ borderColor: "var(--gh-card-border)" }}
    >
      <h2 className="text-base font-bold mb-1 flex items-center gap-2">
        <Bell size={18} aria-hidden />
        Notifications
      </h2>
      <p className="text-sm hub-inline-note mb-4">
        Game updates, wallet activity, and wins go to your in-app bell and this browser when allowed.
        Email is only for account security (verify email, password reset).
      </p>

      <ul className="space-y-3 text-sm">
        <li className="flex gap-3 items-start">
          <Mail className="shrink-0 mt-0.5 text-indigo-600" size={18} />
          <div>
            <p className="font-semibold">Email</p>
            <p className="hub-inline-note">
              Sent to your verified address for verify-email and password-reset links only.
            </p>
          </div>
        </li>
        <li className="flex gap-3 items-start">
          <Smartphone className="shrink-0 mt-0.5 text-indigo-600" size={18} />
          <div className="flex-1 min-w-0">
            <p className="font-semibold">Browser alerts</p>
            <p className={`text-xs mt-0.5 ${toneClass}`}>{pushState.text}</p>
            <div className="flex flex-wrap gap-2 mt-2">
              {typeof Notification !== "undefined" && Notification.permission !== "denied" && (
                <button
                  type="button"
                  className="hub-btn-primary text-xs py-1.5 px-3"
                  onClick={enablePush}
                  disabled={pushBusy || Notification.permission === "granted"}
                >
                  {Notification.permission === "granted" ? "Enabled" : "Enable"}
                </button>
              )}
              {typeof Notification !== "undefined" && Notification.permission === "granted" && (
                <button
                  type="button"
                  className="hub-btn-secondary text-xs py-1.5 px-3"
                  onClick={syncPush}
                  disabled={pushBusy}
                >
                  Refresh this device
                </button>
              )}
            </div>
          </div>
        </li>
      </ul>
    </div>
  );
}
