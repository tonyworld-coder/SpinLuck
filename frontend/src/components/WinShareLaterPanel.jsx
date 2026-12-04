import { useEffect, useState } from "react";
import api from "../api/axios";
import { formatNaira, isAdmin } from "../utils/gameConstants";
import WinShareActions from "./WinShareActions";

export default function WinShareLaterPanel() {
  const [shareable, setShareable] = useState([]);
  const [expandedShareId, setExpandedShareId] = useState(null);

  useEffect(() => {
    if (isAdmin()) {
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        const res = await api.get("/wins/celebrations");
        if (!cancelled) {
          setShareable(Array.isArray(res.data?.shareable) ? res.data.shareable : []);
        }
      } catch {
        if (!cancelled) {
          setShareable([]);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  if (shareable.length === 0) {
    return null;
  }

  return (
    <div className="mb-6 rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-gradient-to-r from-emerald-50 to-green-50 dark:from-emerald-950/50 dark:to-green-950/40 p-5 shadow-sm">
      <h2 className="text-lg font-bold text-emerald-900 dark:text-emerald-50">Share your wins</h2>
      <p className="text-sm text-emerald-800/80 dark:text-emerald-200/90 mt-1">
        Post your results when you&apos;re ready — like on betting apps.
      </p>

      <ul className="mt-4 space-y-3">
        {shareable.map((row) => (
          <li
            key={row.id}
            className="rounded-xl bg-white/80 dark:bg-slate-900/60 border border-emerald-100 dark:border-emerald-900/50 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-gray-900 dark:text-slate-50">{row.game_title}</p>
                <p className="text-sm text-emerald-700 dark:text-emerald-300">
                  {formatNaira(row.amount)}
                  {row.result === "runner_up" ? " · Runner-up" : " · Winner"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExpandedShareId((id) => (id === row.id ? null : row.id))}
                className="text-sm font-semibold text-indigo-600 dark:text-indigo-300 hover:underline"
              >
                {expandedShareId === row.id ? "Hide" : "Share win"}
              </button>
            </div>

            {expandedShareId === row.id && (
              <div className="mt-4 rounded-xl bg-gradient-to-br from-emerald-700 to-green-800 p-4">
                <WinShareActions celebration={row} compact />
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
