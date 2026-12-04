import { useEffect, useRef } from "react";
import api from "../api/axios";
import {
  ONBOARDING_FINISHED_EVENT,
  ONBOARDING_STORAGE_KEY,
  PUSH_REMINDER_SYNC_SNOOZE_UNTIL_KEY,
} from "../utils/sessionUx";
import { WALLET_NOTIFICATIONS_REFRESH_EVENT } from "../utils/walletBalance";

async function localPushSubscriptionExists() {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    return false;
  }
  if (typeof Notification === "undefined" || Notification.permission !== "granted") {
    return false;
  }
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    return Boolean(subscription);
  } catch {
    return false;
  }
}

function isSnoozed() {
  try {
    const until = Number(localStorage.getItem(PUSH_REMINDER_SYNC_SNOOZE_UNTIL_KEY) || "0");
    return until > Date.now();
  } catch {
    return false;
  }
}

/**
 * Creates an in-app bell reminder for players without browser push (server dedupes ~7 days).
 */
export function usePushEnableReminder(active) {
  const syncedRef = useRef(false);

  useEffect(() => {
    if (!active) {
      syncedRef.current = false;
      return;
    }

    if (typeof Notification === "undefined") {
      return;
    }

    if (Notification.permission === "granted") {
      void localPushSubscriptionExists().then((hasSub) => {
        if (hasSub) {
          return;
        }
      });
    }

    const runSync = async () => {
      if (syncedRef.current || isSnoozed()) {
        return;
      }

      if (Notification.permission === "granted") {
        const hasSub = await localPushSubscriptionExists();
        if (hasSub) {
          return;
        }
      }

      syncedRef.current = true;

      try {
        const hasLocal = await localPushSubscriptionExists();
        await api.post("/push/reminder-sync", {
          browser_permission: Notification.permission,
          has_local_subscription: hasLocal,
        });
        window.dispatchEvent(new CustomEvent(WALLET_NOTIFICATIONS_REFRESH_EVENT));
      } catch {
        syncedRef.current = false;
      }
    };

    const onboardingDone = localStorage.getItem(ONBOARDING_STORAGE_KEY);
    if (onboardingDone) {
      void runSync();
    } else {
      const onFinished = () => {
        void runSync();
      };
      window.addEventListener(ONBOARDING_FINISHED_EVENT, onFinished, { once: true });
      return () => window.removeEventListener(ONBOARDING_FINISHED_EVENT, onFinished);
    }
  }, [active]);
}

export function snoozePushReminderSync(days = 3) {
  try {
    const until = Date.now() + days * 24 * 60 * 60 * 1000;
    localStorage.setItem(PUSH_REMINDER_SYNC_SNOOZE_UNTIL_KEY, String(until));
  } catch {
    /* ignore */
  }
}
