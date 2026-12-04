import {
  getMegaDrawRulesLine,
  getPlanPrizeModel,
  getQuickSharedWinRulesLine,
  getRoomLotteryRulesLine,
  getSampledDrawDisclaimerHeadline,
  inferLobbySeatsPerColor,
} from "../utils/gameHelpers";

export default function MegaDrawRulesCallout({
  gameOrPlan,
  className = "",
  compact = false,
}) {
  const model = getPlanPrizeModel(gameOrPlan);

  if (model === "standard") {
    return null;
  }

  if (model === "shared") {
    if (compact) {
      return null;
    }

    const seatsPerColor = inferLobbySeatsPerColor(gameOrPlan);

    return (
      <div
        className={`rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-950 leading-relaxed dark:border-emerald-800/60 dark:bg-emerald-950/35 dark:text-emerald-100 ${className}`.trim()}
        role="note"
      >
        <p className="font-semibold text-emerald-900 dark:text-emerald-50 mb-1">
          Shared win (Quick lobby)
        </p>
        <p>{getQuickSharedWinRulesLine()}</p>
        {seatsPerColor > 1 && (
          <p className="text-xs mt-2 text-emerald-800/90 dark:text-emerald-100/90">
            Each color fits up to {seatsPerColor} players. Player count and colors taken are
            shown separately.
          </p>
        )}
      </div>
    );
  }

  const mega = model === "mega";
  const rules = mega ? getMegaDrawRulesLine(gameOrPlan) : getRoomLotteryRulesLine(gameOrPlan);
  const headline = getSampledDrawDisclaimerHeadline(mega);

  if (compact) {
    return (
      <p
        className={`text-xs leading-snug text-amber-950 dark:text-amber-100 ${className}`.trim()}
        role="note"
      >
        <span className="font-semibold">{headline}</span> {rules}
      </p>
    );
  }

  return (
    <div
      className={`rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 leading-relaxed dark:border-amber-800/60 dark:bg-amber-950/35 dark:text-amber-100 ${className}`.trim()}
      role="note"
    >
      <p className="font-semibold text-amber-900 dark:text-amber-50 mb-1">
        {mega ? "How this mega draw works" : "How this lucky draw works"}
      </p>
      <p className="text-xs font-semibold text-amber-900 dark:text-amber-50 mb-2">
        {headline}
      </p>
      <p>{rules}</p>
    </div>
  );
}
