import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDownLeft, ArrowUpRight, CircleDot } from "lucide-react";
import api from "../../api/axios";
import { formatNaira } from "../../utils/gameConstants";
import { getEliminatedResultLabel, isMegaLotteryGame } from "../../utils/gameHelpers";

function formatWhen(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const now = new Date();
  const sameDay =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear();
  if (sameDay) return "Today";
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (
    d.getDate() === yesterday.getDate() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getFullYear() === yesterday.getFullYear()
  ) {
    return "Yesterday";
  }
  return d.toLocaleDateString();
}

function gameResultLabel(game) {
  if (game.status === "cancelled") return "Cancelled";
  if (game.result === "winner") {
    return isMegaLotteryGame(game) ? "Winner (draw)" : "Winner";
  }
  if (game.result === "runner_up") return "Runner-up";
  if (game.result === "eliminated") return getEliminatedResultLabel(game);
  return "Played";
}

export default function DashboardLatestActivity({ recentGames = [] }) {
  const [feed, setFeed] = useState([]);
  const [tab, setTab] = useState("yours");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await api.get("/community/public-feed");
        if (!cancelled) setFeed((res.data.feed ?? []).slice(0, 5));
      } catch {
        if (!cancelled) setFeed([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const hasYours = recentGames.length > 0;
  const hasCommunity = feed.length > 0;

  if (!hasYours && !hasCommunity) return null;

  const effectiveTab = !hasYours ? "community" : !hasCommunity ? "yours" : tab;

  return (
    <section className="tonyworld-section-card">
      <div className="flex items-center justify-between gap-2 mb-4">
        <h2 className="font-bold text-gray-900 dark:text-white">Latest activity</h2>
        <Link to="/game-history" className="text-xs font-semibold text-violet-600">
          See all
        </Link>
      </div>

      {(hasYours && hasCommunity) && (
        <div className="flex gap-2 mb-4 p-1 bg-gray-100 rounded-xl">
          <button
            type="button"
            onClick={() => setTab("yours")}
            className={`flex-1 text-xs font-semibold py-2 rounded-lg transition ${
              tab === "yours" ? "bg-white shadow text-violet-700" : "text-gray-600"
            }`}
          >
            Yours
          </button>
          <button
            type="button"
            onClick={() => setTab("community")}
            className={`flex-1 text-xs font-semibold py-2 rounded-lg transition ${
              tab === "community" ? "bg-white shadow text-violet-700" : "text-gray-600"
            }`}
          >
            Community
          </button>
        </div>
      )}

      {(!hasCommunity || effectiveTab === "yours") && hasYours && (
        <ul className="space-y-1">
          {recentGames.map((game) => {
            const won = game.result === "winner" || game.result === "runner_up";
            const label = gameResultLabel(game);
            return (
              <li key={game.game_id}>
                <Link
                  to={`/games/${game.game_id}`}
                  className="flex items-center gap-3 py-3 border-b border-gray-50 last:border-0 no-underline text-inherit"
                >
                  <span
                    className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                      won ? "bg-emerald-100 text-emerald-700" : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {won ? <ArrowDownLeft size={18} /> : <ArrowUpRight size={18} />}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{label}</p>
                    <p className="text-xs text-gray-500 truncate">
                      {game.title} · {formatWhen(game.ended_at)}
                    </p>
                  </div>
                  <span
                    className={`text-sm font-bold shrink-0 ${
                      won ? "text-emerald-600" : "text-gray-400"
                    }`}
                  >
                    {won ? "Won" : formatNaira(game.entry_fee)}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {(!hasYours || effectiveTab === "community") && hasCommunity && (
        <ul className="space-y-1">
          {feed.map((item) => (
            <li key={item.game_id}>
              <Link
                to={`/games/${item.game_id}`}
                className="flex items-center gap-3 py-3 border-b border-gray-50 last:border-0 no-underline text-inherit"
              >
                <span className="w-10 h-10 rounded-full bg-violet-100 text-violet-700 flex items-center justify-center shrink-0">
                  <CircleDot size={18} />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">
                    {item.winner_username ? `@${item.winner_username} won` : "Game finished"}
                  </p>
                  <p className="text-xs text-gray-500 truncate">
                    {item.title} · {formatWhen(item.ended_at)}
                  </p>
                </div>
                <span className="text-sm font-semibold text-gray-600 shrink-0">
                  {formatNaira(item.entry_fee)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
