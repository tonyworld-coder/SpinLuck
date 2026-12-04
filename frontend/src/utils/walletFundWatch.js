import {
  dispatchWalletBalanceRefresh,
  dispatchWalletLedgerRefresh,
  dispatchWalletNotificationsRefresh,
} from "./walletBalance";
import { getPendingDepositReference } from "./pendingDeposit";

const FUND_WATCH_UNTIL_KEY = "spinluck-wallet-fund-until";

export const WALLET_FUNDING_SUCCESS_EVENT = "spinluck:wallet-funding-success";

export const WALLET_FUNDING_WATCH_CHANGED_EVENT = "spinluck:wallet-funding-watch-changed";

/** Close PalmPay bank-transfer modal on Wallet page (in addition to funding success). */
export const PALMPAY_TRANSFER_MODAL_CLOSE_EVENT = "spinluck:palmpay-transfer-modal-close";

export function dismissPalmpayTransferModal() {
  window.dispatchEvent(new CustomEvent(PALMPAY_TRANSFER_MODAL_CLOSE_EVENT));
}

export function isWalletFundingWatchActive() {
  return isWalletFundingInProgress() || Boolean(getPendingDepositReference());
}

/** Keep polling wallet UI after user starts PalmPay bank transfer (survives modal close / expiry). */
export function markWalletFundingInProgress(minutes = 25) {
  sessionStorage.setItem(FUND_WATCH_UNTIL_KEY, String(Date.now() + minutes * 60 * 1000));
  window.dispatchEvent(new CustomEvent(WALLET_FUNDING_WATCH_CHANGED_EVENT));
}

export function isWalletFundingInProgress() {
  const until = Number(sessionStorage.getItem(FUND_WATCH_UNTIL_KEY) || 0);

  if (!until || until <= Date.now()) {
    sessionStorage.removeItem(FUND_WATCH_UNTIL_KEY);

    return false;
  }

  return true;
}

export function clearWalletFundingInProgress() {
  sessionStorage.removeItem(FUND_WATCH_UNTIL_KEY);
  window.dispatchEvent(new CustomEvent(WALLET_FUNDING_WATCH_CHANGED_EVENT));
}

export function notifyWalletFundingSuccess() {
  dispatchWalletBalanceRefresh();
  dispatchWalletLedgerRefresh();
  dispatchWalletNotificationsRefresh();
}
