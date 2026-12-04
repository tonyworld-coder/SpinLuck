import { useEffect, useRef } from "react";
import api from "../api/axios";
import { dispatchWalletBalanceUpdated } from "../utils/walletBalance";

const POLL_MS = 20_000;

function hasAuthToken() {
  try {
    return Boolean(localStorage.getItem("token"));
  } catch {
    return false;
  }
}

/**
 * Light header balance refresh — no funding-specific fast polling (avoids API rate limits).
 */
export function useAppWalletSync(active) {
  const lastAvailableRef = useRef(null);

  useEffect(() => {
    if (!active) {
      return;
    }

    const tick = async () => {
      if (!hasAuthToken()) {
        return;
      }

      if (typeof document !== "undefined" && document.hidden) {
        return;
      }

      try {
        const res = await api.get("/wallet/balance", {
          params: { _fresh: Date.now() },
          timeout: 15000,
        });

        const detail = res.data ?? {};
        const available = Number(detail.available_balance ?? detail.balance ?? 0);
        lastAvailableRef.current = available;
        dispatchWalletBalanceUpdated(detail);
      } catch {
        // retry on next interval
      }
    };

    tick();
    const interval = window.setInterval(tick, POLL_MS);

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        tick();
      }
    };

    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", tick);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", tick);
    };
  }, [active]);
}
