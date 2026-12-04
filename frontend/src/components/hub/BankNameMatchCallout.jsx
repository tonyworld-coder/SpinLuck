import { Link } from "react-router-dom";

/** Proactive note: profile full name must match bank records. */
export function BankNameMatchCallout({ profileName, className = "" }) {
  return (
    <div
      className={`rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-2.5 text-xs leading-relaxed text-amber-950 ${className}`}
    >
      <p className="font-semibold text-amber-900">Use your legal bank account name</p>
      <p className="mt-1">
        Your SpinLuck{" "}
        <strong>full name{profileName ? ` (${profileName})` : ""}</strong> must match the name on
        your bank account (as returned by your bank). Update your profile first if they differ.
      </p>
    </div>
  );
}

/** Shown when Paystack/bank verification fails due to name mismatch. */
export function BankNameMismatchAlert({ message, onDismiss }) {
  return (
    <div className="hub-alert-error flex flex-col gap-3">
      <p>{message}</p>
      <Link
        to="/profile"
        state={{ focusName: true }}
        className="hub-btn-primary inline-block text-center text-sm py-2.5 px-4"
        onClick={onDismiss}
      >
        Edit full name in Profile
      </Link>
    </div>
  );
}
