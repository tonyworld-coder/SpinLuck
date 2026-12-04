export const WALLET_BALANCE_REFRESH_EVENT = "spinluck:wallet-balance-refresh";

/** Fired after a successful /wallet/balance poll with API payload in event.detail */
export const WALLET_BALANCE_UPDATED_EVENT = "spinluck:wallet-balance-updated";

/** Fired on /wallet so the ledger refetches deposit rows */
export const WALLET_LEDGER_REFRESH_EVENT = "spinluck:wallet-ledger-refresh";

/** Fired after wallet credit so the notification bell refetches unread count */
export const WALLET_NOTIFICATIONS_REFRESH_EVENT = "spinluck:wallet-notifications-refresh";

export function dispatchWalletBalanceRefresh() {
  window.dispatchEvent(new CustomEvent(WALLET_BALANCE_REFRESH_EVENT));
}

export function dispatchWalletNotificationsRefresh() {
  window.dispatchEvent(new CustomEvent(WALLET_NOTIFICATIONS_REFRESH_EVENT));
}

/** Push balance payload to navbar + wallet hero without an extra GET */
export function dispatchWalletBalanceUpdated(detail) {
  window.dispatchEvent(
    new CustomEvent(WALLET_BALANCE_UPDATED_EVENT, { detail: detail ?? {} }),
  );
}

export function dispatchWalletLedgerRefresh() {
  window.dispatchEvent(new CustomEvent(WALLET_LEDGER_REFRESH_EVENT));
}

/** Navbar, dashboard, and /wallet hero — use after polling or credit detection */
export function publishWalletBalance(detail) {
  dispatchWalletBalanceUpdated(detail);
  dispatchWalletBalanceRefresh();
}
