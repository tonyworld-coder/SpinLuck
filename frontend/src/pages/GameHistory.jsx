import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Trophy } from "lucide-react";
import api from "../api/axios";
import { TableRowsSkeleton } from "../components/Skeleton";
import { formatNaira } from "../utils/gameConstants";
import { getEliminatedResultLabel, isMegaLotteryGame } from "../utils/gameHelpers";
import WinShareActions from "../components/WinShareActions";
import "./gameHistory.css";

const PER_PAGE = 20;

function parseHistoryResponse(response) {
  const payload = response.data;
  const games = Array.isArray(payload?.data) ? payload.data : [];

  return {
    games,
    meta: {
      current_page: Number(payload?.current_page ?? 1),
      last_page: Number(payload?.last_page ?? 1),
      total: Number(payload?.total ?? games.length),
    },
  };
}

function formatEnded(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function statusLabel(gameStatus) {
  if (gameStatus === "cancelled") return "Cancelled";
  if (gameStatus === "completed") return "Settled";
  return gameStatus?.replace(/_/g, " ") ?? "Open";
}

function isWinResult(result) {
  return result === "winner" || result === "runner_up";
}

export default function GameHistory() {
  const [searchParams, setSearchParams] = useSearchParams();
  const mainTab = searchParams.get("tab") === "open" ? "open" : "history";

  const [openGames, setOpenGames] = useState([]);
  const [openLoading, setOpenLoading] = useState(true);

  const [games, setGames] = useState([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState("all");
  const [winsOnly, setWinsOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [shareGameId, setShareGameId] = useState(null);

  const setMainTab = (tab) => {
    setSearchParams(tab === "open" ? { tab: "open" } : {});
  };

  const fetchOpen = useCallback(async () => {
    setOpenLoading(true);
    try {
      const res = await api.get("/games/open");
      setOpenGames(res.data?.games ?? []);
    } catch {
      setOpenGames([]);
    } finally {
      setOpenLoading(false);
    }
  }, []);

  const fetchHistory = useCallback(
    async (pageNum = 1, statusFilter = status, winsFilter = winsOnly) => {
      setLoading(true);
      setError("");

      try {
        const params = { page: pageNum, per_page: PER_PAGE };

        if (statusFilter !== "all") {
          params.status = statusFilter;
        }

        if (winsFilter) {
          params.wins_only = "1";
        }

        const res = await api.get("/games/history", { params });
        const { games: rows, meta } = parseHistoryResponse(res);

        setGames(rows);
        setPage(meta.current_page);
        setLastPage(meta.last_page);
        setTotal(meta.total);
      } catch (err) {
        setError(
          err.response?.data?.message ||
            "Could not load game history. Please try again.",
        );
      } finally {
        setLoading(false);
      }
    },
    [status, winsOnly],
  );

  useEffect(() => {
    if (mainTab === "open") {
      fetchOpen();
    }
  }, [mainTab, fetchOpen]);

  useEffect(() => {
    if (mainTab !== "history") {
      return;
    }
    fetchHistory(1, status, winsOnly);
  }, [mainTab, status, winsOnly, fetchHistory]);

  const handlePageChange = (nextPage) => {
    fetchHistory(nextPage, status, winsOnly);
  };

  const renderHistoryCard = (game) => {
    const player = game.players?.[0];
    const playerResult = player?.result;
    const won = isWinResult(playerResult) && game.status === "completed";
    const lost =
      game.status === "completed" &&
      playerResult &&
      !isWinResult(playerResult);
    const payout = Number(player?.payout_amount ?? 0);
    const canShare =
      won && payout > 0 && player?.id;

    let barLabel = statusLabel(game.status);
    if (won) {
      barLabel = playerResult === "runner_up" ? "Runner-up Won ›" : "Won ›";
    } else if (lost) {
      barLabel = "Lost ›";
    }

    const resultText =
      game.status === "cancelled"
        ? "Refunded"
        : playerResult === "winner"
          ? isMegaLotteryGame(game)
            ? "Winner (draw)"
            : "Winner"
          : playerResult === "runner_up"
            ? "Runner-up"
            : playerResult === "eliminated"
              ? getEliminatedResultLabel(game)
              : "Played";

    return (
      <article key={game.id} className="games-hub-card">
        <div
          className={`games-hub-card-bar ${won ? "won" : lost ? "lost" : "neutral"}`}
        >
          <span>{game.title}</span>
          <span className="flex items-center gap-1">
            {won && <Trophy size={14} />}
            {barLabel}
          </span>
        </div>
        <div className="games-hub-card-body">
          <div className="games-hub-card-row">
            <div>
              <p className="games-hub-card-label">Stake</p>
              <p className="games-hub-card-title">{formatNaira(game.entry_fee)}</p>
            </div>
            <div className="text-right">
              <p className="games-hub-card-label">{won ? "Return" : "Result"}</p>
              {won && payout > 0 ? (
                <p className="games-hub-card-amount">{formatNaira(payout)}</p>
              ) : (
                <p className="games-hub-card-title">{resultText}</p>
              )}
            </div>
          </div>
          <p className="text-xs games-hub-card-label mt-2">{formatEnded(game.ended_at)}</p>
          <div className="games-hub-card-actions">
            {canShare && (
              <button
                type="button"
                onClick={() => setShareGameId((id) => (id === game.id ? null : game.id))}
                className="text-sm font-semibold"
                style={{ color: "var(--gh-accent)" }}
              >
                {shareGameId === game.id ? "Hide share" : "Share win"}
              </button>
            )}
            <Link
              to={`/games/${game.id}`}
              className="text-sm font-semibold text-indigo-500 dark:text-indigo-300"
            >
              View game
            </Link>
          </div>
          {shareGameId === game.id && canShare && (
            <div className="mt-4 rounded-xl bg-gradient-to-br from-emerald-700 to-green-800 p-4 text-white">
              <WinShareActions
                celebration={{
                  id: player.id,
                  game_id: game.id,
                  game_title: game.title,
                  result: player.result,
                  amount: payout,
                  house_choices: player.house_choices,
                }}
                compact
              />
            </div>
          )}
        </div>
      </article>
    );
  };

  const renderOpenCard = (game) => (
    <article key={game.id} className="games-hub-card">
      <div className="games-hub-card-bar neutral">
        <span>{game.title}</span>
        <span className="capitalize">{statusLabel(game.status)}</span>
      </div>
      <div className="games-hub-card-body">
        <div className="games-hub-card-row">
          <div>
            <p className="games-hub-card-label">Stake</p>
            <p className="games-hub-card-title">{formatNaira(game.entry_fee)}</p>
          </div>
          <div className="text-right">
            <p className="games-hub-card-label">Players</p>
            <p className="games-hub-card-title">
              {Number(game.players_joined ?? 0)} / {Number(game.max_players ?? 0)}
            </p>
          </div>
        </div>
        <div className="games-hub-card-actions">
          <Link
            to={`/games/${game.id}`}
            className="text-sm font-bold rounded-full px-4 py-2"
            style={{ background: "var(--gh-accent)", color: "var(--gh-accent-text)" }}
          >
            Open game
          </Link>
        </div>
      </div>
    </article>
  );

  return (
    <div className="games-hub">
      <div className="games-hub-tabs">
        <button
          type="button"
          className={`games-hub-tab ${mainTab === "open" ? "active" : ""}`}
          onClick={() => setMainTab("open")}
        >
          Open games
        </button>
        <button
          type="button"
          className={`games-hub-tab ${mainTab === "history" ? "active" : ""}`}
          onClick={() => setMainTab("history")}
        >
          Game history
        </button>
      </div>

      {mainTab === "open" && (
        <div className="games-hub-list">
          {openLoading ? (
            <TableRowsSkeleton rows={3} />
          ) : openGames.length === 0 ? (
            <div className="games-hub-empty">
              <p>You have no open games right now.</p>
              <Link to="/game-lobby" className="games-hub-empty-cta">
                Live games →
              </Link>
            </div>
          ) : (
            openGames.map(renderOpenCard)
          )}
        </div>
      )}

      {mainTab === "history" && (
        <>
          <div className="games-hub-toolbar">
            <div className="games-hub-pills">
              {[
                { id: "all", label: "All" },
                { id: "completed", label: "Settled" },
                { id: "cancelled", label: "Cancelled" },
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  className={`games-hub-pill ${status === pill.id ? "active" : ""}`}
                  onClick={() => setStatus(pill.id)}
                >
                  {pill.label}
                </button>
              ))}
            </div>
            <div className="games-hub-wins-toggle">
              <Trophy size={16} style={{ color: "var(--gh-accent)" }} />
              <span>Wins only</span>
              <button
                type="button"
                className={`games-hub-switch ${winsOnly ? "on" : ""}`}
                aria-pressed={winsOnly}
                aria-label="Show wins only"
                onClick={() => setWinsOnly((v) => !v)}
              />
            </div>
          </div>

          <div className="games-hub-list">
            {loading && games.length === 0 && !error ? (
              <TableRowsSkeleton rows={5} />
            ) : error && games.length === 0 ? (
              <div className="games-hub-empty">
                <p>{error}</p>
                <button
                  type="button"
                  className="mt-3 underline text-sm"
                  onClick={() => fetchHistory(page, status, winsOnly)}
                >
                  Retry
                </button>
              </div>
            ) : games.length === 0 ? (
              <div className="games-hub-empty">
                <p>
                  {winsOnly
                    ? "No wins in this filter yet — keep spinning!"
                    : "No games in your history yet."}
                </p>
                <Link to="/game-lobby" className="games-hub-empty-cta">
                  Join a game
                </Link>
              </div>
            ) : (
              <>
                {total > 0 && (
                  <p className="text-xs mb-3" style={{ color: "var(--gh-muted)" }}>
                    {total} game{total === 1 ? "" : "s"}
                    {winsOnly ? " · wins only" : ""}
                  </p>
                )}
                {games.map(renderHistoryCard)}
                {lastPage > 1 && (
                  <div className="flex items-center justify-center gap-3 mt-4">
                    <button
                      type="button"
                      onClick={() => handlePageChange(Math.max(1, page - 1))}
                      disabled={page <= 1 || loading}
                      className="games-hub-pill disabled:opacity-50"
                    >
                      Previous
                    </button>
                    <span className="text-sm" style={{ color: "var(--gh-muted)" }}>
                      {page} / {lastPage}
                    </span>
                    <button
                      type="button"
                      onClick={() => handlePageChange(Math.min(lastPage, page + 1))}
                      disabled={page >= lastPage || loading}
                      className="games-hub-pill disabled:opacity-50"
                    >
                      Next
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
