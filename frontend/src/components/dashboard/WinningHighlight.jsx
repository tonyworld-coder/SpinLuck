import { Link } from "react-router-dom";
import { PartyPopper, TrendingUp } from "lucide-react";
import { formatNaira } from "../../utils/gameConstants";

export default function WinningHighlight({ stats }) {
  const totalWon = Number(stats?.total_winnings ?? 0);
  const recent = (stats?.recent_games ?? []).find(
    (g) => g.status === "completed" && (g.result === "winner" || g.result === "runner_up"),
  );

  if (totalWon > 0 && recent) {
    const isWinner = recent.result === "winner";
    return (
      <section className="mb-6 rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/40 dark:to-teal-950/30 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex gap-3">
            <div className="rounded-xl bg-emerald-500 text-white p-2.5 shrink-0">
              <PartyPopper size={22} />
            </div>
            <div>
              <h2 className="font-bold text-emerald-900 dark:text-emerald-100 text-lg">
                {isWinner ? "You're on a roll!" : "Nice run — runner-up!"}
              </h2>
              <p className="text-sm text-emerald-800/80 dark:text-emerald-200/80 mt-1">
                Latest: <strong>{recent.title}</strong>
                {recent.ended_at
                  ? ` · ${new Date(recent.ended_at).toLocaleDateString()}`
                  : ""}
              </p>
              <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-300 mt-2">
                Lifetime winnings: {formatNaira(totalWon)}
              </p>
            </div>
          </div>
          <Link
            to="/game-lobby"
            className="text-sm font-semibold text-emerald-700 dark:text-emerald-300 hover:underline shrink-0"
          >
            Play again →
          </Link>
        </div>
      </section>
    );
  }

  if (totalWon > 0) {
    return (
      <section className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50/80 dark:bg-emerald-950/30 dark:border-emerald-800 px-5 py-4 flex items-center justify-between gap-4">
        <p className="text-sm text-emerald-900 dark:text-emerald-100">
          <span className="font-semibold">Your winnings so far: {formatNaira(totalWon)}.</span>{" "}
          Keep going — the next lobby could be yours.
        </p>
        <Link to="/game-lobby" className="text-sm font-semibold text-emerald-700 hover:underline shrink-0">
          Join game
        </Link>
      </section>
    );
  }

  return (
    <section className="mb-6 rounded-2xl border border-indigo-100 dark:border-indigo-900/50 bg-indigo-50/60 dark:bg-indigo-950/25 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2 text-indigo-900 dark:text-indigo-100">
        <TrendingUp size={20} className="text-indigo-600 shrink-0" />
        <p className="text-sm">
          <span className="font-semibold">Players are winning every day.</span> Fund your wallet,
          pick a lobby, and spin for your share.
        </p>
      </div>
      <Link
        to="/game-lobby"
        className="rounded-xl bg-indigo-600 text-white text-sm font-semibold px-4 py-2 hover:bg-indigo-700"
      >
        Try your luck
      </Link>
    </section>
  );
}
