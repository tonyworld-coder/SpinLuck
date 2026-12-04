import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Radio } from "lucide-react";
import api from "../api/axios";
import { formatNaira } from "../utils/gameConstants";

export default function PublicGamesFeed() {
  const [feed, setFeed] = useState([]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const res = await api.get("/community/public-feed");
        if (!cancelled) setFeed(res.data.feed ?? []);
      } catch {
        if (!cancelled) setFeed([]);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  if (feed.length === 0) return null;

  return (
    <div className="bg-white rounded-2xl shadow p-6 mb-8 border border-gray-100">
      <div className="flex items-center gap-2 mb-4">
        <Radio className="text-green-600" size={20} />
        <h2 className="text-lg font-semibold">Recently completed</h2>
      </div>
      <ul className="space-y-3">
        {feed.map((item) => (
          <li
            key={item.game_id}
            className="flex flex-wrap items-center justify-between gap-2 py-2 border-b border-gray-100 last:border-0"
          >
            <div>
              <p className="font-medium text-sm">{item.title}</p>
              <p className="text-xs text-gray-500">
                {item.winner_username ? (
                  <>
                    Winner <span className="text-green-700">@{item.winner_username}</span>
                  </>
                ) : (
                  "Completed"
                )}
                {item.ended_at
                  ? ` · ${new Date(item.ended_at).toLocaleDateString()}`
                  : ""}
              </p>
            </div>
            <Link
              to={`/games/${item.game_id}`}
              className="text-xs text-indigo-600 hover:underline shrink-0"
            >
              View · {formatNaira(item.entry_fee)}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
