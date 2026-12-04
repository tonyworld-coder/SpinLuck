import { getPlanPrizeModel, getPlanPrizeModelLabel } from "../utils/gameHelpers";

const BADGE_CLASS = {
  shared:
    "bg-emerald-100 text-emerald-900 ring-1 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-100 dark:ring-emerald-800",
  sampled:
    "bg-amber-100 text-amber-950 ring-1 ring-amber-200 dark:bg-amber-950/45 dark:text-amber-100 dark:ring-amber-800",
  mega:
    "bg-violet-100 text-violet-950 ring-1 ring-violet-200 dark:bg-violet-950/45 dark:text-violet-100 dark:ring-violet-800",
};

export default function PlanPrizeModelBadge({ gameOrPlan, className = "" }) {
  const model = getPlanPrizeModel(gameOrPlan);
  const label = getPlanPrizeModelLabel(model);

  if (!label || !BADGE_CLASS[model]) {
    return null;
  }

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold tracking-wide ${BADGE_CLASS[model]} ${className}`.trim()}
      title={
        model === "shared"
          ? "Everyone on the winning color shares the pool"
          : "Winning color alone does not guarantee a prize"
      }
    >
      {label}
    </span>
  );
}
