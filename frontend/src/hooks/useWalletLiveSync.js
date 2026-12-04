import { useEffect } from "react";
import { PENDING_DEPOSIT_CHANGED_EVENT } from "../utils/pendingDeposit";
import { WALLET_BALANCE_REFRESH_EVENT } from "../utils/walletBalance";

/**
 * Refreshes wallet lists when balance/pending deposit changes — no background interval.
 */
export function useWalletLiveSync({
  enabled,
  depositsPage,
  withdrawalsPage,
  fetchWallet,
}) {
  useEffect(() => {
    if (!enabled) {
      return;
    }

    const refresh = () => {
      void fetchWallet({
        depositsPageNum: depositsPage,
        withdrawalsPageNum: withdrawalsPage,
        silent: true,
      });
    };

    window.addEventListener(WALLET_BALANCE_REFRESH_EVENT, refresh);
    window.addEventListener(PENDING_DEPOSIT_CHANGED_EVENT, refresh);

    return () => {
      window.removeEventListener(WALLET_BALANCE_REFRESH_EVENT, refresh);
      window.removeEventListener(PENDING_DEPOSIT_CHANGED_EVENT, refresh);
    };
  }, [enabled, fetchWallet, depositsPage, withdrawalsPage]);
}
