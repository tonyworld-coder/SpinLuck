import { Download, X } from "lucide-react";
import { usePwaInstall } from "../hooks/usePwaInstall";
import { getSnoozeButtonLabel, installPromptMessage } from "../utils/pwaInstall";

export default function InstallPrompt() {
  const {
    deferred,
    isIos,
    revealAfterOnboarding,
    showBanner,
    dismissBanner,
    triggerInstall,
  } = usePwaInstall();

  const showInstallButton = Boolean(deferred);

  if (!showBanner) return null;

  return (
    <div className="install-prompt fixed bottom-4 left-4 right-4 md:left-auto md:right-6 md:max-w-sm z-40 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-600 shadow-xl rounded-2xl p-4">
      <div className="flex gap-3">
        <Download className="text-indigo-600 shrink-0" size={22} />
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-sm">Install SpinLuck</p>
          <p className="text-xs text-gray-500 dark:text-slate-400 mt-1">
            {installPromptMessage(deferred, isIos, revealAfterOnboarding)}
          </p>
          <p className="text-xs text-gray-400 dark:text-slate-500 mt-1">
            Using the website? Install once — we&apos;ll stop asking after you add the app.
          </p>
          <div className="flex gap-2 mt-3">
            {showInstallButton && (
              <button
                type="button"
                onClick={() => triggerInstall()}
                className="text-sm font-semibold bg-indigo-600 text-white px-3 py-1.5 rounded-lg"
              >
                Install
              </button>
            )}
            <button
              type="button"
              onClick={dismissBanner}
              className="text-sm text-gray-600 dark:text-slate-300 px-2 py-1.5"
            >
              {getSnoozeButtonLabel()}
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={dismissBanner}
          aria-label="Dismiss"
          className="shrink-0"
        >
          <X size={18} className="text-gray-400" />
        </button>
      </div>
    </div>
  );
}
