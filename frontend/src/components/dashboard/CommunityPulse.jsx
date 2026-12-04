import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Radio } from "lucide-react";
import api from "../../api/axios";
import { formatNaira } from "../../utils/gameConstants";

export default function CommunityPulse() {
  const [feed, setFeed] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const res = await api.get("/community/public-feed");
        if (!cancelled) setFeed((res.data.feed ?? []).slice(0, 6));
      } catch {
        if (!cancelled) setFeed([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="rounded-2xl border border-gray-100 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 mb-6 animate-pulse h-32" />
    );
  }

  if (feed.length === 0) return null;

  return (
    <section className="mb-6 rounded-2xl border border-gray-100 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <Radio className="text-emerald-600" size={20} />
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Community pulse</h2>
        </div>
        <p className="text-xs text-gray-500 dark:text-slate-400">Recently finished games</p>
      </div>
      <ul className="divide-y divide-gray-100 dark:divide-slate-800">
        {feed.map((item) => (
          <li
            key={item.game_id}
            className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
          >
            <div className="min-w-0">
              <p className="font-medium text-sm text-gray-900 dark:text-white truncate">{item.title}</p>
              <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">
                {item.winner_username ? (
                  <>
                    <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                      @{item.winner_username}
                    </span>{" "}
                    took the win
                  </>
                ) : (
                  "Game completed"
                )}
                {item.ended_at ? ` · ${new Date(item.ended_at).toLocaleDateString()}` : ""}
              </p>
            </div>
            <Link
              to={`/games/${item.game_id}`}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline shrink-0"
            >
              {formatNaira(item.entry_fee)} stake
            </Link>
          </li>
        ))}
      </ul>
      <Link to="/game-lobby" className="inline-block mt-4 text-sm font-semibold text-indigo-600 hover:underline">
        Join the next draw →
      </Link>
    </section>
  );
}
