export function isPaidDepositStatus(status) {
  const s = String(status ?? "").toLowerCase();

  return s === "success" || s === "completed" || s === "paid";
}

/**
 * True only when this transfer's reference is success in the deposit list.
 * Do not use localStorage pending refs — they caused false "funded" and hid the modal.
 */
export function palmpayTransferIsPaidInList(transfer, deposits) {
  const ref = String(transfer?.reference ?? "").trim();

  if (!ref || !Array.isArray(deposits) || deposits.length === 0) {
    return false;
  }

  return deposits.some(
    (row) =>
      String(row.reference ?? "").trim() === ref && isPaidDepositStatus(row.status),
  );
}
