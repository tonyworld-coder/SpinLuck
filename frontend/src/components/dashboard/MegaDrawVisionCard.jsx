import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Rocket, Users } from "lucide-react";
import api from "../../api/axios";
import { formatNaira } from "../../utils/gameConstants";
import {
  ALLOWED_GAME_ENTRY_FEES,
  DEFAULT_GAME_ENTRY_FEE,
  getPlanPrizeBreakdown,
} from "../../utils/gameHelpers";

const MEGA_TARGET = 1_000_000;

function formatPlayers(n) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1)}M`;
  if (n >= 1_000) return `${Math.round(n / 1000)}K`;
  return String(n);
}

export default function MegaDrawVisionCard({ communityPlayers = 0 }) {
  const [plans, setPlans] = useState([]);
  const [stake, setStake] = useState(DEFAULT_GAME_ENTRY_FEE);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await api.get("/game-plans");
        const raw = res.data;
        const list = Array.isArray(raw) ? raw : raw?.plans ?? [];
        if (!cancelled) setPlans(list);
      } catch {
        if (!cancelled) setPlans([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const showcasePlans = useMemo(() => {
    const list = Array.isArray(plans) ? plans : [];
    const picks = [10_000, 100_000, 1_000_000];
    return picks
      .map((max) => list.find((p) => Number(p.max_players) === max))
      .filter(Boolean);
  }, [plans]);

  const megaPlan = useMemo(
    () => (plans ?? []).find((p) => Number(p.max_players) === MEGA_TARGET),
    [plans],
  );

  const megaBreakdown = megaPlan ? getPlanPrizeBreakdown(megaPlan, stake) : null;

  const progressPct = Math.min(100, (Number(communityPlayers) / MEGA_TARGET) * 100);

  return (
    <section className="mb-6 rounded-2xl border border-violet-200 dark:border-violet-900/60 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
      <div className="bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-4 text-white">
        <div className="flex items-center gap-2">
          <Rocket size={20} />
          <h2 className="font-bold text-lg">The big picture</h2>
        </div>
        <p className="text-sm text-violet-100 mt-1">
          Prize pools grow with players and stake — here&apos;s what a full mega draw could pay.
        </p>
      </div>

      <div className="p-5 sm:p-6 space-y-5">
        <div>
          <div className="flex justify-between text-xs text-gray-600 dark:text-slate-400 mb-1">
            <span className="flex items-center gap-1">
              <Users size={14} /> Community
            </span>
            <span>
              {formatPlayers(communityPlayers)} / {formatPlayers(MEGA_TARGET)} players
            </span>
          </div>
          <div className="h-2 rounded-full bg-gray-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-500 to-indigo-500 transition-all duration-500"
              style={{ width: `${Math.max(progressPct, 2)}%` }}
            />
          </div>
          <p className="text-xs text-gray-500 dark:text-slate-500 mt-1">
            Road to the 1M-player mega draw — every signup counts.
          </p>
        </div>

        <div>
          <p className="text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wide mb-2">
            Preview stake
          </p>
          <div className="flex flex-wrap gap-2">
            {ALLOWED_GAME_ENTRY_FEES.map((fee) => (
              <button
                key={fee}
                type="button"
                onClick={() => setStake(fee)}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold border transition ${
                  stake === fee
                    ? "bg-indigo-600 text-white border-indigo-600"
                    : "border-gray-200 dark:border-slate-600 text-gray-700 dark:text-slate-200 hover:border-indigo-300"
                }`}
              >
                {formatNaira(fee)}
              </button>
            ))}
          </div>
        </div>

        {megaBreakdown && (
          <div className="rounded-xl bg-violet-50 dark:bg-violet-950/30 border border-violet-100 dark:border-violet-900/50 p-4">
            <p className="font-semibold text-gray-900 dark:text-white">
              At full {formatPlayers(MEGA_TARGET)} players · {formatNaira(stake)} stake
            </p>
            <ul className="mt-3 space-y-2 text-sm text-gray-700 dark:text-slate-300">
              <li>
                <strong>{megaBreakdown.winnerCount}</strong> winners ×{" "}
                <strong>{formatNaira(megaBreakdown.winnerEach)}</strong> each
              </li>
              {Number(megaBreakdown.runnerUpCount) > 0 && (
                <li>
                  <strong>{megaBreakdown.runnerUpCount}</strong> runner-ups ×{" "}
                  <strong>{formatNaira(megaBreakdown.runnerEach)}</strong> each
                </li>
              )}
            </ul>
            <p className="text-xs text-gray-500 dark:text-slate-500 mt-2">
              Amounts scale with stake (e.g. {formatNaira(stake)} vs ₦200 reference).
            </p>
          </div>
        )}

        {showcasePlans.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-3">
            {showcasePlans.map((plan) => {
              const b = getPlanPrizeBreakdown(plan, stake);
              return (
                <div
                  key={plan.max_players}
                  className="rounded-xl border border-gray-100 dark:border-slate-700 p-3 text-sm"
                >
                  <p className="font-semibold text-gray-900 dark:text-white">
                    {formatPlayers(plan.max_players)} players
                  </p>
                  <p className="text-xs text-gray-500 dark:text-slate-400 mt-1">
                    {b.winnerCount} × {formatNaira(b.winnerEach)}
                    {Number(b.runnerUpCount) > 0
                      ? ` · ${b.runnerUpCount} × ${formatNaira(b.runnerEach)}`
                      : ""}
                  </p>
                </div>
              );
            })}
          </div>
        )}

        <Link
          to="/game-lobby"
          className="inline-block text-sm font-semibold text-indigo-600 dark:text-indigo-300 hover:underline"
        >
          See live lobbies & stakes →
        </Link>
      </div>
    </section>
  );
}
