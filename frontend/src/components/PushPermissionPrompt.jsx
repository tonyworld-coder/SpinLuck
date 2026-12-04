import { useEffect, useState } from "react";
import { Bell, X } from "lucide-react";

import {
  ONBOARDING_FINISHED_EVENT,
  ONBOARDING_STORAGE_KEY,
  PUSH_PROMPT_DISMISS_KEY,
} from "../utils/sessionUx";
import { snoozePushReminderSync } from "../hooks/usePushEnableReminder";
import { requestNotificationPermissionAndSubscribe } from "../utils/webPush";

const DELAY_MS = 4000;

export default function PushPermissionPrompt() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (localStorage.getItem(PUSH_PROMPT_DISMISS_KEY)) return;
    if (!("Notification" in window)) return;
    if (Notification.permission === "granted") return;
    if (Notification.permission === "denied") return;

    let timer = null;

    const schedule = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => setVisible(true), DELAY_MS);
    };

    const onboardingDone = localStorage.getItem(ONBOARDING_STORAGE_KEY);
    if (onboardingDone) {
      schedule();
    } else {
      window.addEventListener(ONBOARDING_FINISHED_EVENT, schedule, { once: true });
    }

    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener(ONBOARDING_FINISHED_EVENT, schedule);
    };
  }, []);

  const dismiss = () => {
    localStorage.setItem(PUSH_PROMPT_DISMISS_KEY, "1");
    snoozePushReminderSync(3);
    setVisible(false);
  };

  const enable = async () => {
    try {
      await requestNotificationPermissionAndSubscribe();
    } catch {
      // ignore
    }
    dismiss();
  };

  if (!visible) return null;

  return (
    <div className="fixed bottom-20 left-4 right-4 md:left-auto md:right-6 md:max-w-sm z-[35] bg-white dark:bg-slate-800 border shadow-lg rounded-xl p-4 flex gap-3">
      <Bell className="text-indigo-600 shrink-0" size={22} />
      <div className="flex-1">
        <p className="font-semibold text-sm">Browser notifications</p>
        <p className="text-xs text-gray-500 dark:text-slate-400 mt-1">
          Get game, wallet, and win alerts on this device even when SpinLuck is in the background
          (email is only for verify and password reset).
        </p>
        <div className="flex gap-2 mt-2">
          <button
            type="button"
            onClick={enable}
            className="text-xs font-semibold bg-indigo-600 text-white px-3 py-1.5 rounded-lg"
          >
            Allow
          </button>
          <button type="button" onClick={dismiss} className="text-xs text-gray-500 px-2">
            Later
          </button>
        </div>
      </div>
      <button type="button" onClick={dismiss} aria-label="Dismiss">
        <X size={16} className="text-gray-400" />
      </button>
    </div>
  );
}
