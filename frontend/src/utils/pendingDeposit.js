const PENDING_DEPOSIT_REF_KEY = "spinluck-pending-deposit-ref";

export const PENDING_DEPOSIT_CHANGED_EVENT = "spinluck:pending-deposit-changed";

function notifyPendingDepositChanged() {
  window.dispatchEvent(new CustomEvent(PENDING_DEPOSIT_CHANGED_EVENT));
}

export function setPendingDepositReference(reference) {
  if (reference) {
    localStorage.setItem(PENDING_DEPOSIT_REF_KEY, String(reference));
  } else {
    localStorage.removeItem(PENDING_DEPOSIT_REF_KEY);
  }
  notifyPendingDepositChanged();
}

export function getPendingDepositReference() {
  const ref = localStorage.getItem(PENDING_DEPOSIT_REF_KEY);
  return ref && ref.trim() !== "" ? ref.trim() : null;
}

export function clearPendingDepositReference() {
  localStorage.removeItem(PENDING_DEPOSIT_REF_KEY);
  notifyPendingDepositChanged();
}
