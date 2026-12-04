import { Building2 } from "lucide-react";

export default function HubBankAccountCard({
  bankName,
  accountName,
  accountNumber,
  verifiedAt,
  onRemove,
  removing,
  canRemove,
}) {
  const verified = Boolean(verifiedAt);

  return (
    <article className="games-hub-card">
      <div className={`games-hub-card-bar ${verified ? "won" : "pending"}`}>
        <span className="flex items-center gap-2">
          <Building2 size={16} aria-hidden />
          {bankName}
        </span>
        <span>{verified ? "Verified" : "Pending"}</span>
      </div>
      <div className="games-hub-card-body">
        <p className="games-hub-card-title">{accountName}</p>
        <p className="games-hub-card-desc font-mono tracking-wide">{accountNumber}</p>
        {canRemove && (
          <div className="games-hub-card-actions">
            <button
              type="button"
              onClick={onRemove}
              disabled={removing}
              className="text-sm font-semibold text-red-600 dark:text-red-400 disabled:opacity-50"
            >
              {removing ? "Removing…" : "Remove account"}
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
