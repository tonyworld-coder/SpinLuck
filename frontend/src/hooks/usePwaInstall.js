import { useCallback, useEffect, useState } from "react";
import {
  canShowInstallBanner,
  isIosDevice,
  markInstalled,
  migrateLegacyInstallDismiss,
  snoozeInstallPrompt,
} from "../utils/pwaInstall";
import {
  clearDeferredInstallPrompt,
  consumeOnboardingRevealPending,
  getDeferredInstallPrompt,
  PWA_DEFERRED_READY_EVENT,
} from "../utils/pwaInstallBridge";
import {
  ONBOARDING_FINISHED_EVENT,
  ONBOARDING_STORAGE_KEY,
} from "../utils/sessionUx";

function applyDeferredPrompt(setDeferred, setVisible) {
  const pending = getDeferredInstallPrompt();
  if (pending) {
    setDeferred(pending);
    setVisible(true);
  }
}

function applyOnboardingReveal(setRevealAfterOnboarding, setVisible, ios) {
  setRevealAfterOnboarding(true);
  if (ios) setVisible(true);
}

/**
 * Tracks beforeinstallprompt and whether the floating banner may show (browser, not snoozed).
 */
export function usePwaInstall() {
  const [deferred, setDeferred] = useState(() => getDeferredInstallPrompt());
  const [isIos, setIsIos] = useState(false);
  const [visible, setVisible] = useState(false);
  const [revealAfterOnboarding, setRevealAfterOnboarding] = useState(false);

  useEffect(() => {
    migrateLegacyInstallDismiss();

    const ios = isIosDevice();
    setIsIos(ios);

    applyDeferredPrompt(setDeferred, setVisible);

    if (consumeOnboardingRevealPending() && canShowInstallBanner()) {
      applyOnboardingReveal(setRevealAfterOnboarding, setVisible, ios);
    }

    try {
      const onboardingDone = localStorage.getItem(ONBOARDING_STORAGE_KEY);
      if (ios && onboardingDone && canShowInstallBanner()) {
        setVisible(true);
      }
    } catch {
      /* ignore */
    }

    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferred(e);
      setVisible(true);
    };

    const onInstalled = () => {
      markInstalled();
      clearDeferredInstallPrompt();
      setDeferred(null);
      setVisible(false);
      setRevealAfterOnboarding(false);
    };

    const onDeferredReady = () => {
      applyDeferredPrompt(setDeferred, setVisible);
    };

    const onOnboardingFinished = () => {
      if (!canShowInstallBanner()) return;
      applyOnboardingReveal(setRevealAfterOnboarding, setVisible, ios);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    window.addEventListener(PWA_DEFERRED_READY_EVENT, onDeferredReady);
    window.addEventListener(ONBOARDING_FINISHED_EVENT, onOnboardingFinished);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
      window.removeEventListener(PWA_DEFERRED_READY_EVENT, onDeferredReady);
      window.removeEventListener(ONBOARDING_FINISHED_EVENT, onOnboardingFinished);
    };
  }, []);

  const dismissBanner = useCallback(() => {
    snoozeInstallPrompt();
    setVisible(false);
    setRevealAfterOnboarding(false);
  }, []);

  const triggerInstall = useCallback(async () => {
    const promptEvent = deferred ?? getDeferredInstallPrompt();
    if (!promptEvent) return { outcome: "unavailable" };
    promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    if (choice.outcome === "accepted") {
      markInstalled();
      clearDeferredInstallPrompt();
      setDeferred(null);
      setVisible(false);
      setRevealAfterOnboarding(false);
    } else {
      snoozeInstallPrompt();
      setVisible(false);
      setRevealAfterOnboarding(false);
    }
    return choice;
  }, [deferred]);

  const eligible = canShowInstallBanner();
  const showBanner =
    eligible &&
    (revealAfterOnboarding || (visible && (Boolean(deferred) || isIos)));

  return {
    deferred,
    isIos,
    visible,
    revealAfterOnboarding,
    showBanner,
    dismissBanner,
    triggerInstall,
  };
}
