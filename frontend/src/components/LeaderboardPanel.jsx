import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Trophy } from "lucide-react";
import api from "../api/axios";
import { formatNaira } from "../utils/gameConstants";
import PaginationBar from "./PaginationBar";

const PER_PAGE = 5;

function paginateClientSide(allRows, pageNum) {
  const total = allRows.length;
  const lastPage = Math.max(1, Math.ceil(total / PER_PAGE));
  const page = Math.min(Math.max(1, pageNum), lastPage);
  const offset = (page - 1) * PER_PAGE;

  return {
    rows: allRows.slice(offset, offset + PER_PAGE),
    page,
    lastPage,
    total,
  };
}

export default function LeaderboardPanel({ compact = false }) {
  const [leaderboard, setLeaderboard] = useState([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const loadPage = useCallback(async (pageNum) => {
    setLoading(true);
    setLoadError("");

    try {
      const res = await api.get("/community/leaderboard", {
        params: { page: pageNum },
      });

      const pagination = res.data?.pagination;
      const serverRows = Array.isArray(res.data?.leaderboard) ? res.data.leaderboard : [];

      if (pagination && Number(pagination.last_page) >= 1) {
        setLeaderboard(serverRows);
        setPage(Number(pagination.page) || pageNum);
        setLastPage(Number(pagination.last_page) || 1);
        setTotal(Number(pagination.total) || serverRows.length);
        return;
      }

      const legacy = paginateClientSide(serverRows, pageNum);
      setLeaderboard(legacy.rows);
      setPage(legacy.page);
      setLastPage(legacy.lastPage);
      setTotal(legacy.total);
    } catch {
      setLeaderboard([]);
      setLastPage(1);
      setTotal(0);
      setLoadError("Could not load the leaderboard right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPage(1);
  }, [loadPage]);

  const handlePageChange = (nextPage) => {
    loadPage(nextPage);
  };

  const rankOffset = (page - 1) * PER_PAGE;

  if (loading && leaderboard.length === 0 && !loadError) {
    return (
      <div
        className={`bg-white dark:bg-slate-900 rounded-2xl shadow p-6 border border-gray-100 dark:border-slate-800 animate-pulse h-40 ${
          compact ? "" : "mb-8"
        }`}
      />
    );
  }

  const shellClass = compact
    ? "tonyworld-section-card h-full mb-0"
    : "bg-white dark:bg-slate-900 rounded-2xl shadow p-5 sm:p-6 border border-gray-100 dark:border-slate-800 mb-8";

  if (!loading && !loadError && total === 0 && leaderboard.length === 0) {
    return (
      <div className={shellClass}>
        <div className="flex items-center gap-2 mb-2">
          <Trophy className="text-amber-500" size={22} />
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Top winners (30d)</h2>
        </div>
        <p className="text-sm text-gray-500 dark:text-slate-400">No winning payouts in the last 30 days yet.</p>
        <Link
          to="/game-lobby"
          className="inline-block mt-4 text-sm font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
        >
          Play for the board →
        </Link>
      </div>
    );
  }

  return (
    <div className={shellClass}>
      <div className="flex items-center gap-2 mb-4">
        <Trophy className="text-amber-500" size={22} />
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Top winners (30d)</h2>
      </div>

      {loadError ? (
        <div className="text-sm text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded-xl px-3 py-2 mb-3">
          {loadError}{" "}
          <button
            type="button"
            onClick={() => loadPage(page)}
            className="font-semibold underline"
          >
            Retry
          </button>
        </div>
      ) : null}

      <ol className={`space-y-1 ${loading ? "opacity-60" : ""}`}>
        {leaderboard.map((row, index) => (
          <li
            key={`${row.username}-${rankOffset + index}`}
            className="flex items-center justify-between gap-2 py-2 border-b border-gray-100 dark:border-slate-800 last:border-0"
          >
            <span className="text-sm text-gray-800 dark:text-slate-200">
              <span className="font-bold text-indigo-600 dark:text-indigo-400 w-7 inline-block">
                #{rankOffset + index + 1}
              </span>
              @{row.username}
            </span>
            <span className="text-sm font-semibold tabular-nums text-gray-900 dark:text-slate-100">
              {formatNaira(row.total_won)}
            </span>
          </li>
        ))}
      </ol>

      <PaginationBar
        page={page}
        lastPage={lastPage}
        total={total}
        onPageChange={handlePageChange}
        loading={loading}
        itemLabel="winners"
        compact={compact}
      />

      <Link
        to="/game-lobby"
        className="inline-block mt-4 text-sm font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
      >
        Play for the board →
      </Link>
    </div>
  );
}
