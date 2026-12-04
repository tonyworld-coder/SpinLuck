import { useEffect } from "react";
import { usePageVisible } from "./usePageVisible";
import { dispatchWalletBalanceRefresh } from "../utils/walletBalance";

const BALANCE_TICK_MS = 5000;

/** Keeps header wallet balance fresh on every page while logged in. */
export function useLoggedInBalanceRefresh(isLoggedIn) {
  const pageVisible = usePageVisible();

  useEffect(() => {
    if (!isLoggedIn || !pageVisible) {
      return;
    }

    const tick = () => dispatchWalletBalanceRefresh();

    tick();
    const interval = window.setInterval(tick, BALANCE_TICK_MS);

    return () => window.clearInterval(interval);
  }, [isLoggedIn, pageVisible]);
}
