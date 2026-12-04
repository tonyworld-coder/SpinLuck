import { useEffect } from "react";
import { usePageVisible } from "./usePageVisible";

const WALLET_POLL_MS = 4000;

/** Refetch /wallet on an interval while the Wallet page is open (no gating). */
export function useWalletPageAutoRefresh({ ready, fetchWallet, depositsPage, withdrawalsPage }) {
  const pageVisible = usePageVisible();

  useEffect(() => {
    if (!ready || !pageVisible) {
      return;
    }

    const run = () => {
      void fetchWallet({
        depositsPageNum: depositsPage,
        withdrawalsPageNum: withdrawalsPage,
        silent: true,
      });
    };

    run();
    const interval = window.setInterval(run, WALLET_POLL_MS);

    return () => window.clearInterval(interval);
  }, [ready, pageVisible, fetchWallet, depositsPage, withdrawalsPage]);
}
