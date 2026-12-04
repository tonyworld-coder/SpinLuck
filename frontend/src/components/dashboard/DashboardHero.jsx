import { Link } from "react-router-dom";
import { Sparkles, Wallet } from "lucide-react";
import { formatNaira } from "../../utils/gameConstants";

export default function DashboardHero({ user, stats }) {
  const balance = Number(stats?.available_balance ?? 0);
  const winnings = Number(stats?.total_winnings ?? 0);

  return (
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-800 text-white p-6 sm:p-8 mb-6 shadow-lg">
      <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-white/10 blur-2xl" aria-hidden />
      <div className="absolute -left-10 bottom-0 h-32 w-32 rounded-full bg-indigo-400/20 blur-xl" aria-hidden />

      <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div>
          <p className="text-indigo-100 text-sm font-medium">Welcome back</p>
          <h1 className="text-2xl sm:text-3xl font-bold mt-1">{user?.name}</h1>
          <p className="text-indigo-200/90 text-sm mt-1">@{user?.username}</p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
          <div className="rounded-2xl bg-white/10 backdrop-blur border border-white/15 px-5 py-3 min-w-[140px]">
            <p className="text-xs text-indigo-100 flex items-center gap-1">
              <Wallet size={14} /> Available
            </p>
            <p className="text-xl font-bold tabular-nums">{formatNaira(balance)}</p>
          </div>
          {winnings > 0 && (
            <div className="rounded-2xl bg-emerald-500/20 backdrop-blur border border-emerald-300/30 px-5 py-3 min-w-[140px]">
              <p className="text-xs text-emerald-100 flex items-center gap-1">
                <Sparkles size={14} /> Total won
              </p>
              <p className="text-xl font-bold tabular-nums">{formatNaira(winnings)}</p>
            </div>
          )}
          <Link
            to="/game-lobby"
            className="inline-flex justify-center items-center rounded-2xl bg-white text-indigo-700 font-semibold px-6 py-3.5 hover:bg-indigo-50 transition shadow-md"
          >
            Join a game
          </Link>
        </div>
      </div>
    </section>
  );
}
