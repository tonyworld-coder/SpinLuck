import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Wallet } from "lucide-react";
import api from "../api/axios";
import { formatNaira, isAdmin } from "../utils/gameConstants";
import { usePageVisible } from "../hooks/usePageVisible";
import {
  WALLET_BALANCE_REFRESH_EVENT,
  WALLET_BALANCE_UPDATED_EVENT,
} from "../utils/walletBalance";

export default function NavbarWalletBalance() {
  const [balance, setBalance] = useState(null);
  const location = useLocation();
  const pageVisible = usePageVisible();

  const applyBalancePayload = useCallback((payload) => {
    if (!payload || typeof payload !== "object") {
      return;
    }

    const next = Number(payload.available_balance ?? payload.balance ?? 0);

    if (!Number.isFinite(next)) {
      return;
    }

    setBalance(next);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const res = await api.get("/wallet/balance", {
        params: { _fresh: Date.now() },
        timeout: 10000,
      });
      applyBalancePayload(res.data);
    } catch {
      // Keep last known balance if the request fails.
    }
  }, [applyBalancePayload]);

  useEffect(() => {
    if (!pageVisible) {
      return;
    }

    refresh();
  }, [location.pathname, pageVisible, refresh]);

  useEffect(() => {
    const onRefresh = () => {
      refresh();
    };

    const onUpdated = (event) => {
      applyBalancePayload(event.detail);
    };

    window.addEventListener(WALLET_BALANCE_REFRESH_EVENT, onRefresh);
    window.addEventListener(WALLET_BALANCE_UPDATED_EVENT, onUpdated);

    return () => {
      window.removeEventListener(WALLET_BALANCE_REFRESH_EVENT, onRefresh);
      window.removeEventListener(WALLET_BALANCE_UPDATED_EVENT, onUpdated);
    };
  }, [refresh, applyBalancePayload]);

  const label = balance === null ? "…" : formatNaira(balance);

  const className = "navbar-wallet-balance";
  const title = isAdmin()
    ? "Available balance (player wallet)"
    : "Available balance — tap to fund wallet";
  const inner = (
    <>
      <Wallet size={16} className="navbar-wallet-balance-icon shrink-0" aria-hidden />
      <span className="navbar-wallet-balance-amount">{label}</span>
    </>
  );

  if (isAdmin()) {
    return (
      <span className={className} title={title} aria-label={`Wallet balance ${label}`}>
        {inner}
      </span>
    );
  }

  return (
    <Link
      to="/wallet"
      className={className}
      title={title}
      aria-label={`Wallet balance ${label}`}
    >
      {inner}
    </Link>
  );
}
