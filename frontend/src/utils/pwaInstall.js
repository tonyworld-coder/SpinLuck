const LEGACY_DISMISS_KEY = "spinluck-pwa-install-dismiss";
export const SNOOZE_UNTIL_KEY = "spinluck-pwa-install-snooze-until";
export const SNOOZE_COUNT_KEY = "spinluck-pwa-install-snooze-count";
export const SNOOZE_LAST_AT_KEY = "spinluck-pwa-install-snooze-last-at";
export const INSTALLED_KEY = "spinluck-pwa-installed";

export const MAX_SNOOZE_DAYS = 7;
export const INACTIVITY_RESET_DAYS = 30;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function isStandalonePwa() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: fullscreen)").matches ||
    window.navigator.standalone === true
  );
}

export function isIosDevice() {
  if (typeof navigator === "undefined") return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
}

export function isInstallMarkedComplete() {
  try {
    return localStorage.getItem(INSTALLED_KEY) === "1";
  } catch {
    return false;
  }
}

function getSnoozeCountRaw() {
  try {
    const raw = localStorage.getItem(SNOOZE_COUNT_KEY);
    const n = raw ? Number(raw) : 0;
    return Number.isNaN(n) || n < 0 ? 0 : Math.floor(n);
  } catch {
    return 0;
  }
}

function setSnoozeCount(count) {
  try {
    localStorage.setItem(SNOOZE_COUNT_KEY, String(Math.max(0, count)));
  } catch {
    /* ignore */
  }
}

/** Reset escalating snooze after 30 days without pressing snooze. */
export function applySnoozeInactivityReset() {
  try {
    const lastRaw = localStorage.getItem(SNOOZE_LAST_AT_KEY);
    if (!lastRaw) return;
    const last = Number(lastRaw);
    if (Number.isNaN(last)) return;
    if (Date.now() - last >= INACTIVITY_RESET_DAYS * MS_PER_DAY) {
      setSnoozeCount(0);
      localStorage.removeItem(SNOOZE_LAST_AT_KEY);
    }
  } catch {
    /* ignore */
  }
}

export function getUpcomingSnoozeDays() {
  applySnoozeInactivityReset();
  const count = getSnoozeCountRaw();
  return Math.min(count + 1, MAX_SNOOZE_DAYS);
}

export function getSnoozeButtonLabel() {
  const days = getUpcomingSnoozeDays();
  if (days === 1) return "Remind me tomorrow";
  return `Remind me in ${days} days`;
}

export function markInstalled() {
  try {
    localStorage.setItem(INSTALLED_KEY, "1");
    localStorage.removeItem(SNOOZE_UNTIL_KEY);
    localStorage.removeItem(SNOOZE_COUNT_KEY);
    localStorage.removeItem(SNOOZE_LAST_AT_KEY);
    localStorage.removeItem(LEGACY_DISMISS_KEY);
  } catch {
    /* ignore */
  }
}

/** Clears snooze / installed flags so install prompts can show again (new account on same device). */
export function resetDevicePwaPromptState() {
  try {
    localStorage.removeItem(SNOOZE_UNTIL_KEY);
    localStorage.removeItem(SNOOZE_COUNT_KEY);
    localStorage.removeItem(SNOOZE_LAST_AT_KEY);
    localStorage.removeItem(INSTALLED_KEY);
    localStorage.removeItem(LEGACY_DISMISS_KEY);
  } catch {
    /* ignore */
  }
}

export function isSnoozed() {
  applySnoozeInactivityReset();
  try {
    const raw = localStorage.getItem(SNOOZE_UNTIL_KEY);
    if (!raw) return false;
    const until = Number(raw);
    if (Number.isNaN(until) || Date.now() >= until) {
      localStorage.removeItem(SNOOZE_UNTIL_KEY);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function snoozeInstallPrompt() {
  try {
    applySnoozeInactivityReset();
    const days = getUpcomingSnoozeDays();
    const until = Date.now() + days * MS_PER_DAY;
    localStorage.setItem(SNOOZE_UNTIL_KEY, String(until));
    localStorage.setItem(SNOOZE_LAST_AT_KEY, String(Date.now()));
    setSnoozeCount(getSnoozeCountRaw() + 1);
  } catch {
    /* ignore */
  }
}

/** @deprecated permanent dismiss — migrated to snooze */
export function migrateLegacyInstallDismiss() {
  try {
    if (localStorage.getItem(LEGACY_DISMISS_KEY)) {
      snoozeInstallPrompt();
      localStorage.removeItem(LEGACY_DISMISS_KEY);
    }
  } catch {
    /* ignore */
  }
}

export function canShowInstallBanner() {
  applySnoozeInactivityReset();
  if (isStandalonePwa()) return false;
  if (isInstallMarkedComplete()) return false;
  if (isSnoozed()) return false;
  return true;
}

export function canShowInstallInProfile() {
  if (isStandalonePwa()) return false;
  if (isInstallMarkedComplete()) return false;
  return true;
}

export function installPromptMessage(deferred, isIos, afterOnboarding = false) {
  if (isIos && !deferred) {
    return "Tap Share → Add to Home Screen for quick access.";
  }
  if (afterOnboarding && !deferred) {
    return "Add SpinLuck to your home screen — use Install below when it appears, or your browser menu (⋮).";
  }
  return "Add to your home screen for a faster, app-like experience.";
}
