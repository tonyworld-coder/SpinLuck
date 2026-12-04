/** Captures PWA events before React mounts (avoids missing beforeinstallprompt). */

export const PWA_DEFERRED_READY_EVENT = "spinluck-pwa-deferred-ready";

let deferredPrompt = null;
let onboardingRevealPending = false;
let initialized = false;

export function initGlobalPwaInstallBridge() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    window.dispatchEvent(new CustomEvent(PWA_DEFERRED_READY_EVENT));
  });

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
  });
}

export function getDeferredInstallPrompt() {
  return deferredPrompt;
}

export function clearDeferredInstallPrompt() {
  deferredPrompt = null;
}

export function markOnboardingRevealPending() {
  onboardingRevealPending = true;
}

export function consumeOnboardingRevealPending() {
  const pending = onboardingRevealPending;
  onboardingRevealPending = false;
  return pending;
}

export function isOnboardingRevealPending() {
  return onboardingRevealPending;
}
