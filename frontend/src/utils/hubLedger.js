import { formatNaira } from "./gameConstants";

export const TX_TYPE_LABELS = {
  deposit: "Deposit",
  withdrawal: "Withdrawal",
  game_entry: "Game entry",
  winning: "Winner payout",
  runner_up: "Runner-up payout",
  bonus: "Bonus",
  refund: "Refund",
};

export function formatTxType(type) {
  return TX_TYPE_LABELS[type] ?? String(type ?? "").replace(/_/g, " ");
}

export function isDebitType(type) {
  return type === "withdrawal" || type === "game_entry";
}

export function ledgerBarKind({ status, type, variant = "transaction" }) {
  const s = String(status ?? "").toLowerCase();

  if (s === "pending" || s === "processing") {
    return "pending";
  }

  if (s === "failed" || s === "cancelled") {
    return "lost";
  }

  if (variant === "deposit") {
    if (s === "success" || s === "completed" || !s) {
      return "won";
    }
  }

  if (variant === "transaction" && !isDebitType(type)) {
    if (s === "success" || s === "completed") {
      return "won";
    }
  }

  if (variant === "withdrawal" || isDebitType(type)) {
    if (s === "success" || s === "completed") {
      return "neutral";
    }
  }

  return "neutral";
}

export function ledgerBarTitle({ status, type, variant, label, failureReason }) {
  if (label) return label;

  const s = String(status ?? "").toLowerCase();
  const typeLabel = variant === "deposit" ? "Deposit" : variant === "withdrawal" ? "Withdrawal" : formatTxType(type);

  if (s === "pending") return `${typeLabel} · Pending`;
  if (s === "failed") {
    if (failureReason === "user_cancelled") return `${typeLabel} · Cancelled`;
    if (failureReason === "expired") return `${typeLabel} · Expired`;
    return `${typeLabel} · Failed`;
  }
  if (s === "success" || s === "completed") return `${typeLabel} · Success`;

  return typeLabel;
}

export function ledgerStatusPill(status, failureReason) {
  const s = String(status ?? "").toLowerCase();
  if (s === "failed") {
    if (failureReason === "user_cancelled") return "cancelled";
    if (failureReason === "expired") return "expired";
    return "failed";
  }
  return s || "—";
}

export function depositAmountMuted(status, failureReason) {
  const s = String(status ?? "").toLowerCase();
  if (s === "success") return false;
  if (s === "pending") return false;
  return s === "failed";
}

export function formatLedgerWhen(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatSignedAmount(amount, type, variant) {
  const n = Number(amount) || 0;
  const debit = variant === "withdrawal" || isDebitType(type);
  const prefix = debit ? "−" : "+";
  return `${prefix}${formatNaira(n)}`;
}
