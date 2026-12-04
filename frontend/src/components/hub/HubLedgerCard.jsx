import {
  depositAmountMuted,
  formatLedgerWhen,
  formatSignedAmount,
  ledgerBarKind,
  ledgerBarTitle,
  ledgerStatusPill,
} from "../../utils/hubLedger";

export default function HubLedgerCard({
  title,
  subtitle,
  amount,
  type,
  status,
  variant = "transaction",
  description,
  reference,
  createdAt,
  footer,
  failureReason,
}) {
  const barKind = ledgerBarKind({ status, type, variant });
  const barTitle = ledgerBarTitle({ status, type, variant, label: title, failureReason });
  const signed = formatSignedAmount(amount, type, variant);
  const isDebit = signed.startsWith("−");
  const mutedAmount = variant === "deposit" && depositAmountMuted(status, failureReason);

  return (
    <article className="games-hub-card">
      <div className={`games-hub-card-bar ${barKind}`}>
        <span>{barTitle}</span>
        <span>{ledgerStatusPill(status, failureReason)}</span>
      </div>
      <div className="games-hub-card-body">
        <div className="games-hub-card-row">
          <div>
            {subtitle && <p className="games-hub-card-label">{subtitle}</p>}
            <p
              className={`games-hub-card-amount ${isDebit ? "debit" : ""} ${mutedAmount ? "opacity-50" : ""}`}
              style={!isDebit ? undefined : {}}
            >
              {signed}
            </p>
          </div>
        </div>
        {description && <p className="games-hub-card-desc">{description}</p>}
        {reference && (
          <p className="games-hub-card-desc font-mono text-[11px]">Ref: {reference}</p>
        )}
        <p className="games-hub-card-label mt-2">{formatLedgerWhen(createdAt)}</p>
        {footer && <div className="games-hub-card-actions">{footer}</div>}
      </div>
    </article>
  );
}
