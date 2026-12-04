import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import {
  canShowInstallInProfile,
  installPromptMessage,
  isIosDevice,
  markInstalled,
  migrateLegacyInstallDismiss,
} from "../utils/pwaInstall";

export default function InstallAppCard() {
  const [deferred, setDeferred] = useState(null);
  const [isIos, setIsIos] = useState(false);
  const [show, setShow] = useState(false);

  useEffect(() => {
    migrateLegacyInstallDismiss();
    setIsIos(isIosDevice());
    setShow(canShowInstallInProfile());

    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferred(e);
    };

    const onInstalled = () => {
      markInstalled();
      setDeferred(null);
      setShow(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferred) return;
    deferred.prompt();
    const choice = await deferred.userChoice;
    if (choice.outcome === "accepted") {
      markInstalled();
      setDeferred(null);
      setShow(false);
    }
  };

  if (!show) return null;

  return (
    <div className="bg-indigo-50 dark:bg-indigo-950/40 rounded-2xl shadow p-6 border border-indigo-100 dark:border-indigo-900/50 mb-6">
      <div className="flex gap-3">
        <Download className="text-indigo-600 shrink-0 mt-0.5" size={22} />
        <div className="flex-1 min-w-0">
          <h2 className="text-lg font-semibold text-indigo-900 dark:text-indigo-100">
            Install the app
          </h2>
          <p className="text-sm text-indigo-800/80 dark:text-indigo-200/80 mt-1">
            {installPromptMessage(deferred, isIos)}
          </p>
          {deferred && (
            <button
              type="button"
              onClick={install}
              className="mt-3 text-sm font-semibold bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700"
            >
              Install SpinLuck
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
