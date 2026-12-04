import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

/**
 * Browser "Back" from sensitive pages (payment return, auth completion) often hits
 * Paystack or a stale form. Redirect to a safe in-app route instead.
 *
 * @param {string} fallbackPath - e.g. "/wallet"
 * @param {boolean} active - when false, no listener is attached
 */
export function useRedirectBrowserBack(fallbackPath, active = true) {
  const navigate = useNavigate();

  useEffect(() => {
    if (!active || !fallbackPath) {
      return undefined;
    }

    window.history.pushState({ spinluckBackGuard: true }, "", window.location.href);

    const onPopState = () => {
      navigate(fallbackPath, { replace: true });
    };

    window.addEventListener("popstate", onPopState);

    return () => window.removeEventListener("popstate", onPopState);
  }, [active, fallbackPath, navigate]);
}

/**
 * Replace the current history entry (drops external checkout pages from the stack).
 */
export function useReplaceCurrentHistoryEntry() {
  useEffect(() => {
    const { pathname, search, hash } = window.location;
    window.history.replaceState(
      { spinluckHistoryReplace: true },
      "",
      `${pathname}${search}${hash}`,
    );
  }, []);
}
