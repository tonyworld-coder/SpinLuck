import { resetDevicePwaPromptState } from "./pwaInstall";
import { markOnboardingRevealPending } from "./pwaInstallBridge";

export const ONBOARDING_STORAGE_KEY = "spinluck-onboarding-v1-done";
export const PUSH_PROMPT_DISMISS_KEY = "spinluck-push-prompt-dismiss";
/** Snooze in-app bell “enable push” reminders (separate from floating banner dismiss). */
export const PUSH_REMINDER_SYNC_SNOOZE_UNTIL_KEY = "spinluck-push-reminder-sync-snooze-until";
export const ONBOARDING_FINISHED_EVENT = "spinluck-onboarding-finished";
const LAST_USER_ID_KEY = "spinluck-last-user-id";

export function notifyOnboardingFinished() {
  if (typeof window === "undefined") return;
  markOnboardingRevealPending();
  window.dispatchEvent(new CustomEvent(ONBOARDING_FINISHED_EVENT));
}

export function clearFirstTimeUxFlags() {
  try {
    localStorage.removeItem(ONBOARDING_STORAGE_KEY);
    localStorage.removeItem(PUSH_PROMPT_DISMISS_KEY);
    localStorage.removeItem(PUSH_REMINDER_SYNC_SNOOZE_UNTIL_KEY);
    resetDevicePwaPromptState();
  } catch {
    /* ignore */
  }
}

/**
 * When the signed-in user changes (new registration, different login), restore onboarding / PWA / push UX.
 */
export function syncSessionUserUx(user) {
  if (!user?.id) return;

  try {
    const id = String(user.id);
    const previous = localStorage.getItem(LAST_USER_ID_KEY);

    if (previous === id) return;

    if (previous === null) {
      localStorage.setItem(LAST_USER_ID_KEY, id);
      return;
    }

    clearFirstTimeUxFlags();
    localStorage.setItem(LAST_USER_ID_KEY, id);
  } catch {
    /* ignore */
  }
}

/** After account deletion — next signup on this device should feel like a new user. */
export function clearSessionUserUxTracking() {
  try {
    localStorage.removeItem(LAST_USER_ID_KEY);
    clearFirstTimeUxFlags();
  } catch {
    /* ignore */
  }
}
