import { useEffect, useState } from "react";
import { BarChart3 } from "lucide-react";
import api from "../api/axios";
import { formatNaira, isAdmin } from "../utils/gameConstants";

export default function PersonalStatsPanel() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    if (isAdmin()) return;

    let cancelled = false;

    (async () => {
      try {
        const res = await api.get("/community/player-insights");
        if (!cancelled) setStats(res.data);
      } catch {
        if (!cancelled) setStats(null);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  if (isAdmin() || !stats) return null;

  return (
    <div className="bg-white rounded-2xl shadow p-6 mb-8 border border-gray-100">
      <div className="flex items-center gap-2 mb-4">
        <BarChart3 className="text-indigo-600" size={22} />
        <h2 className="text-lg font-semibold">Your stats</h2>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 text-center">
        <div className="rounded-xl bg-gray-50 p-3">
          <p className="text-2xl font-bold text-indigo-600">{stats.games_this_week}</p>
          <p className="text-xs text-gray-500 mt-1">Games this week</p>
        </div>
        <div className="rounded-xl bg-gray-50 p-3">
          <p className="text-2xl font-bold">{stats.wins}</p>
          <p className="text-xs text-gray-500 mt-1">Total wins</p>
        </div>
        <div className="rounded-xl bg-gray-50 p-3">
          <p className="text-2xl font-bold">{stats.win_rate_percent}%</p>
          <p className="text-xs text-gray-500 mt-1">Win rate</p>
        </div>
        <div className="rounded-xl bg-gray-50 p-3">
          <p className="text-2xl font-bold text-sm sm:text-base">
            {formatNaira(stats.total_won_30d)}
          </p>
          <p className="text-xs text-gray-500 mt-1">Won (30 days)</p>
        </div>
        <div className="rounded-xl bg-gray-50 p-3 col-span-2 sm:col-span-1">
          <p className="text-2xl font-bold">
            {stats.leaderboard_rank_30d ? `#${stats.leaderboard_rank_30d}` : "—"}
          </p>
          <p className="text-xs text-gray-500 mt-1">30-day rank</p>
        </div>
      </div>
    </div>
  );
}
