import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { LoaderCircle, Swords, Users } from "lucide-react";
import api from "../api/axios";
import { getWithRetry } from "../api/fetchWithRetry";
import Loader from "../components/Loader";
import ColorPathPicker from "../components/ColorPathPicker";
import CountdownDisplay from "../components/CountdownDisplay";
import ConfirmModal from "../components/ConfirmModal";
import MegaDrawRulesCallout from "../components/MegaDrawRulesCallout";
import PlanPrizeModelBadge from "../components/PlanPrizeModelBadge";
import {
  formatCountdownHint,
  formatHouseLabel,
  formatNaira,
  getHouseColorByNumber,
  isAdmin,
  LOBBY_RECENT_HOURS,
  PRE_START_SECONDS,
} from "../utils/gameConstants";
import {
  getStageOneHouses,
  getPlanStageCount,
  getPlanStageConfigs,
  getJoinDeadlineRemaining,
  getJoinWindowLabel,
  getMinScheduledDrawDatetimeLocal,
  getPreStartRemaining,
  getCountdownRemaining,
  getScheduledDrawGuidance,
  canJoinGame,
  isCountdownUrgent,
  isLobbyOpenStatus,
  isScheduledDrawTooSoon,
  requiresScheduledDraw,
  formatDeadlineLabel,
  getGamePrizeBreakdown,
  getPlanPrizeBreakdown,
  isRoomLotteryGame,
  isQuickSharedWinGame,
  getRoomLotteryRulesLine,
  getQuickSharedWinRulesLine,
  getPlanPrizeModel,
  DEFAULT_GAME_ENTRY_FEE,
  ALLOWED_GAME_ENTRY_FEES,
  groupPlansByZone,
  buildDefaultGameTitle,
  isDuelGame,
  plansForLobbyCreation,
  canonicalizeMegaGameHouseSlots,
} from "../utils/gameHelpers";
import { useCountdownBeeps } from "../hooks/useCountdownBeeps";
import { useDuelPublicConfig } from "../hooks/useDuelPublicConfig";
import { usePageVisible } from "../hooks/usePageVisible";
import { unlockGameAudio } from "../utils/gameSounds";
import { hapticSuccess } from "../utils/haptics";
import { dispatchWalletBalanceRefresh } from "../utils/walletBalance";
import "../styles/hubShell.css";

const RECENT_PER_PAGE = 5;

const lobbyCalloutPanelClass =
  "rounded-xl border border-indigo-100 bg-indigo-50 px-4 py-3.5 text-sm text-gray-700 shadow-sm dark:border-slate-500 dark:bg-slate-700 dark:text-slate-100 dark:shadow-md dark:shadow-black/30";

function LobbyPrizeSummary({ breakdown, gameOrPlan, className = "mb-4", showPlatform = false }) {
  if (!breakdown || Number(breakdown.winnerCount) <= 0) {
    return null;
  }

  return (
    <div className={`${lobbyCalloutPanelClass} ${className}`.trim()}>
      <p className="text-xs font-semibold uppercase tracking-wide text-indigo-800 dark:text-indigo-200 mb-1.5">
        Prizes if lobby fills
      </p>
      <ul className="space-y-2 leading-relaxed">
        <li>
          <span className="font-medium text-gray-900 dark:text-slate-50">Winners</span> (
          {Number(breakdown.winnerCount).toLocaleString()}
          {gameOrPlan && isRoomLotteryGame(gameOrPlan) ? " lucky seats" : ""}):{" "}
          {formatNaira(breakdown.winnerEach)} each
        </li>
        {gameOrPlan && isRoomLotteryGame(gameOrPlan) && (
          <li className="text-xs text-gray-600 dark:text-slate-300 leading-snug">
            {getRoomLotteryRulesLine(gameOrPlan)}
          </li>
        )}
        {gameOrPlan && isQuickSharedWinGame(gameOrPlan) && (
          <li className="text-xs text-gray-600 dark:text-slate-300 leading-snug">
            {getQuickSharedWinRulesLine()}
          </li>
        )}
        {Number(breakdown.runnerUpCount) > 0 && (
          <li>
            <span className="font-medium text-gray-900 dark:text-slate-50">Runner-ups</span> (
            {Number(breakdown.runnerUpCount).toLocaleString()}):{" "}
            {formatNaira(breakdown.runnerEach)} each
          </li>
        )}
        {showPlatform && (
          <li>
            <span className="font-medium text-gray-900 dark:text-slate-50">Platform</span>:{" "}
            {Number(breakdown.platformPct)}% ({formatNaira(breakdown.platformAmount)})
          </li>
        )}
      </ul>
    </div>
  );
}

function parseLobbyRecent(recent) {
  const games = Array.isArray(recent?.data) ? recent.data : [];

  return {
    games,
    meta: {
      current_page: Number(recent?.current_page ?? 1),
      last_page: Number(recent?.last_page ?? 1),
      total: Number(recent?.total ?? games.length),
    },
  };
}

export default function GameLobby() {
  const navigate = useNavigate();
  const [activeGames, setActiveGames] = useState([]);
  const [recentGames, setRecentGames] = useState([]);
  const [recentPage, setRecentPage] = useState(1);
  const [recentLastPage, setRecentLastPage] = useState(1);
  const [recentTotal, setRecentTotal] = useState(0);
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [recentLoading, setRecentLoading] = useState(false);
  const [recentError, setRecentError] = useState("");
  const [selectedGame, setSelectedGame] = useState(null);
  const [houseChoices, setHouseChoices] = useState({ "1": 1 });
  const [joinLoading, setJoinLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({
    game_plan_id: "",
    entry_fee: DEFAULT_GAME_ENTRY_FEE,
    scheduled_draw_at: "",
  });
  const [createLoading, setCreateLoading] = useState(false);
  const [nowTick, setNowTick] = useState(Date.now());
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelLoading, setCancelLoading] = useState(false);
  const fetchInFlightRef = useRef(null);
  const hasLoadedOnceRef = useRef(false);
  const lobbyRetryRef = useRef(null);
  const pageVisible = usePageVisible();
  const { visible: duelVisible, stakes: duelStakes } = useDuelPublicConfig({ poll: true });

  const joinableGames = useMemo(
    () =>
      activeGames.filter(
        (game) => canJoinGame(game) && !isAdmin(),
      ),
    [activeGames],
  );

  const ongoingGames = useMemo(
    () =>
      activeGames.filter((game) => {
        if (canJoinGame(game)) {
          return false;
        }

        if (game.status === "running" || game.status === "starting") {
          return true;
        }

        if (game.joined) {
          return true;
        }

        return (
          isLobbyOpenStatus(game.status) &&
          Number(game.players_joined) >= Number(game.max_players)
        );
      }),
    [activeGames],
  );

  const clearLobbyRetry = () => {
    if (lobbyRetryRef.current) {
      clearTimeout(lobbyRetryRef.current);
      lobbyRetryRef.current = null;
    }
  };

  const scheduleLobbyRetry = (page) => {
    clearLobbyRetry();

    lobbyRetryRef.current = setTimeout(() => {
      lobbyRetryRef.current = null;
      fetchLobby(page, { retry: true });
    }, 4000);
  };

  const fetchLobby = async (
    page = recentPage,
    { silent = false, activeOnly = false, retry = false } = {},
  ) => {
    if (silent && fetchInFlightRef.current) {
      return fetchInFlightRef.current;
    }

    const showFullPageLoader = !silent && !hasLoadedOnceRef.current;
    const showRecentLoader = !silent && !activeOnly && hasLoadedOnceRef.current;

    if (showFullPageLoader) {
      setLoading(true);
    }

    if (showRecentLoader) {
      setRecentLoading(true);
    }

    if (!silent && !activeOnly) {
      setRecentError("");
    }

    const runRequest = () =>
      api.get("/games/lobby", {
        params: activeOnly
          ? { scope: "active" }
          : { recent_page: page, recent_per_page: RECENT_PER_PAGE },
        timeout: activeOnly ? 20000 : 45000,
      });

    const promise = (async () => {
      try {
        const res =
          silent || activeOnly
            ? await runRequest()
            : await getWithRetry(() => runRequest(), {
                maxAttempts: retry ? 4 : 8,
              });

        setActiveGames(
          Array.isArray(res.data?.active)
            ? res.data.active.map((game) => canonicalizeMegaGameHouseSlots(game))
            : [],
        );

        if (!activeOnly) {
          const { games, meta } = parseLobbyRecent(res.data?.recent);
          setRecentGames(games);
          setRecentPage(meta.current_page);
          setRecentLastPage(meta.last_page);
          setRecentTotal(meta.total);
          setRecentError("");
        }

        hasLoadedOnceRef.current = true;
        clearLobbyRetry();
      } catch (err) {
        console.error(err);

        if (silent) {
          return;
        }

        if (!hasLoadedOnceRef.current) {
          scheduleLobbyRetry(page);
          return;
        }

        setRecentError("Could not refresh lobby. Retrying…");
        scheduleLobbyRetry(page);
      } finally {
        if (showFullPageLoader && hasLoadedOnceRef.current) {
          setLoading(false);
        }

        if (showRecentLoader) {
          setRecentLoading(false);
        }
      }
    })();

    if (silent) {
      fetchInFlightRef.current = promise;
      promise.finally(() => {
        if (fetchInFlightRef.current === promise) {
          fetchInFlightRef.current = null;
        }
      });
    }

    return promise;
  };

  const fetchPlans = async () => {
    try {
      const res = await api.get("/game-plans");
      setPlans(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error(err);
      setPlans([]);
    }
  };

  const refreshLobby = async () => {
    await fetchLobby(recentPage);
  };

  const openCancel = (game) => {
    setCancelTarget(game);
    setCancelReason("");
    setError("");
    setSuccess("");
  };

  const confirmCancel = async () => {
    if (!cancelTarget) return;

    setCancelLoading(true);
    setError("");

    try {
      const res = await api.post(`/games/${cancelTarget.id}/cancel`, {
        reason: cancelReason.trim() || undefined,
      });

      setSuccess(res.data?.message || "Game cancelled and players refunded.");
      setCancelTarget(null);
      setCancelReason("");
      await refreshLobby();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to cancel game.");
    } finally {
      setCancelLoading(false);
    }
  };

  useEffect(() => {
    fetchPlans();
  }, []);

  useEffect(() => {
    fetchLobby(recentPage);

    return () => clearLobbyRetry();
  }, [recentPage]);

  const hasActiveLobby = activeGames.some(
    (game) =>
      isLobbyOpenStatus(game.status) ||
      game.status === "starting" ||
      game.status === "running",
  );

  useEffect(() => {
    if (!pageVisible) return;

    const pollMs = hasActiveLobby ? 3000 : 10000;

    const interval = setInterval(() => {
      fetchLobby(recentPage, { silent: true, activeOnly: true });
    }, pollMs);

    return () => clearInterval(interval);
  }, [hasActiveLobby, recentPage, pageVisible]);

  useEffect(() => {
    if (!pageVisible || activeGames.length === 0) {
      return undefined;
    }

    const timer = setInterval(() => setNowTick(Date.now()), 1000);

    return () => clearInterval(timer);
  }, [pageVisible, activeGames.length]);

  const openJoin = (game) => {
    setSelectedGame(game);
    setError("");
    setSuccess("");
    const stageCount = Number(game.stages) || 1;
    const initial = {};
    for (let s = 1; s <= stageCount; s++) {
      initial[String(s)] = 1;
    }
    setHouseChoices(initial);
  };

  const joinNeedsFunding = (message) => {
    if (!message) return false;
    const lower = message.toLowerCase();
    return lower.includes("insufficient") && lower.includes("wallet");
  };

  const submitJoin = async () => {
    if (!selectedGame) return;

    unlockGameAudio();
    setJoinLoading(true);
    setError("");

    try {
      const res = await api.post("/games/join", {
        game_id: selectedGame.id,
        house_choices: houseChoices,
      });

      hapticSuccess();
      setSuccess(res.data?.message || "Joined successfully!");
      setSelectedGame(null);
      dispatchWalletBalanceRefresh();
      await refreshLobby();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to join game");
    } finally {
      setJoinLoading(false);
    }
  };

  const submitCreate = async (e) => {
    e.preventDefault();
    setCreateLoading(true);
    setError("");

    const plan = lobbyCreatePlans.find(
      (item) => String(item.id) === String(createForm.game_plan_id),
    );

    if (
      plan &&
      requiresScheduledDraw(plan.max_players) &&
      isScheduledDrawTooSoon(plan.max_players, createForm.scheduled_draw_at)
    ) {
      const guidance = getScheduledDrawGuidance(plan.max_players);
      setError(
        `Scheduled draw must be at least ${guidance.minDays} days from now. Recommended: ${guidance.label}.`,
      );
      setCreateLoading(false);
      return;
    }

    try {
      if (!plan) {
        setError("Please select a game plan.");
        setCreateLoading(false);
        return;
      }

      const payload = {
        title: buildDefaultGameTitle(plan.max_players, createForm.entry_fee),
        game_plan_id: createForm.game_plan_id,
        entry_fee: Number(createForm.entry_fee) || DEFAULT_GAME_ENTRY_FEE,
      };

      if (createForm.scheduled_draw_at) {
        payload.scheduled_draw_at = new Date(createForm.scheduled_draw_at).toISOString();
      }

      const res = await api.post("/games", payload);
      setShowCreate(false);
      setCreateForm({
        game_plan_id: "",
        entry_fee: DEFAULT_GAME_ENTRY_FEE,
        scheduled_draw_at: "",
      });
      setSuccess(res.data?.message || "Game created! Join window is open.");
      setRecentPage(1);
      await fetchLobby(1);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to create game");
    } finally {
      setCreateLoading(false);
    }
  };

  const stageOneHouses = getStageOneHouses;

  const beepGame =
    selectedGame && (isLobbyOpenStatus(selectedGame.status) || selectedGame.status === "starting")
      ? selectedGame
      : activeGames
          .filter((g) => isLobbyOpenStatus(g.status) || g.status === "starting")
          .sort((a, b) => {
            const aRem =
              a.status === "starting"
                ? getPreStartRemaining(a)
                : getJoinDeadlineRemaining(a);
            const bRem =
              b.status === "starting"
                ? getPreStartRemaining(b)
                : getJoinDeadlineRemaining(b);

            return aRem - bRem;
          })[0] ?? null;

  const lobbyCreatePlans = useMemo(
    () => plansForLobbyCreation(plans),
    [plans],
  );

  const selectedPlan = lobbyCreatePlans.find(
    (plan) => String(plan.id) === String(createForm.game_plan_id),
  );
  const scheduleGuidance = selectedPlan
    ? getScheduledDrawGuidance(selectedPlan.max_players)
    : null;
  const scheduleTooSoon =
    selectedPlan &&
    requiresScheduledDraw(selectedPlan.max_players) &&
    createForm.scheduled_draw_at &&
    isScheduledDrawTooSoon(selectedPlan.max_players, createForm.scheduled_draw_at);

  const generatedCreateTitle = useMemo(() => {
    if (!selectedPlan) {
      return "";
    }

    return buildDefaultGameTitle(
      selectedPlan.max_players,
      Number(createForm.entry_fee) || DEFAULT_GAME_ENTRY_FEE,
    );
  }, [selectedPlan, createForm.entry_fee]);

  useCountdownBeeps(!!beepGame, () =>
    beepGame ? getCountdownRemaining(beepGame) : 999,
  );

  const goJoinGame = (game) => {
    unlockGameAudio();
    navigate(`/games/${game.id}?join=1`);
  };

  const renderHubLobbyCard = (game, { emphasizeJoin = false } = {}) => {
    const duel = isDuelGame(game);
    const fillPercent = Math.round(
      (Number(game.players_joined ?? 0) / Number(game.max_players || 1)) * 100,
    );
    const showJoin = canJoinGame(game) && !isAdmin();

    return (
      <article key={`hub-${game.id}`} className="games-hub-card">
        <div className={`games-hub-card-bar ${duel ? "pending" : "won"}`}>
          <span className="flex items-center gap-2">
            {duel && <Swords size={14} aria-hidden />}
            {game.title}
          </span>
          <span className="capitalize">{game.status.replace("_", " ")}</span>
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
                {Number(game.players_joined ?? 0).toLocaleString()} /{" "}
                {Number(game.max_players ?? 0).toLocaleString()}
              </p>
            </div>
          </div>
          <div className="w-full rounded-full h-1.5 mt-2 mb-1" style={{ background: "var(--gh-card-border)" }}>
            <div
              className="h-1.5 rounded-full transition-all"
              style={{ width: `${fillPercent}%`, background: "var(--gh-accent)" }}
            />
          </div>
          {duel && (
            <p className="games-hub-card-desc">2-Players — random color pair · pick the open side to join.</p>
          )}
          <div className="games-hub-card-actions">
            {showJoin && (
              <button
                type="button"
                onClick={() => goJoinGame(game)}
                className="text-sm font-bold rounded-full px-4 py-2"
                style={{
                  background: emphasizeJoin ? "var(--gh-accent)" : "var(--gh-accent)",
                  color: "var(--gh-accent-text)",
                }}
              >
                Join now
              </button>
            )}
            <Link
              to={`/games/${game.id}`}
              className="text-sm font-semibold text-indigo-500 dark:text-indigo-300"
            >
              View
            </Link>
          </div>
        </div>
      </article>
    );
  };

  const renderGameCard = (game) => {
    const houses = stageOneHouses(game);
    const fillPercent = Math.round(
      (Number(game.players_joined ?? 0) / Number(game.max_players || 1)) * 100,
    );
    const joinRemaining = isLobbyOpenStatus(game.status)
      ? getJoinDeadlineRemaining(game)
      : null;
    const preStartRemaining =
      game.status === "starting" ? getPreStartRemaining(game) : null;
    const isFinished = game.status === "completed" || game.status === "cancelled";
    const isCancelled = game.status === "cancelled";
    void nowTick;
    const prizeBreakdown = getGamePrizeBreakdown(game, plans);

    return (
      <div
        key={game.id}
        className={`bg-white rounded-2xl shadow p-6 border ${
          isFinished ? "border-gray-200 opacity-95" : "border-gray-100"
        }`}
      >
        <div className="flex flex-wrap justify-between gap-4 mb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold">{game.title}</h2>
              <PlanPrizeModelBadge gameOrPlan={game} />
            </div>
            <p className="text-sm text-gray-500">
              {formatNaira(game.entry_fee)} stake · {Number(game.stages) || 1} stage
              {Number(game.stages) > 1 ? "s" : ""} · {Number(game.houses) || 10} colors
            </p>
            {prizeBreakdown && Number(prizeBreakdown.winnerCount) > 0 && (
              <p className="text-sm font-semibold text-indigo-700 mt-1">
                Win up to {formatNaira(prizeBreakdown.winnerEach)}
                {Number(prizeBreakdown.runnerUpCount) > 0
                  ? ` · Runner-up ${formatNaira(prizeBreakdown.runnerEach)}`
                  : ""}
              </p>
            )}
          </div>
          <div className="text-right">
            <span
              className={`inline-block px-3 py-1 rounded-full text-sm font-medium capitalize ${
                game.status === "waiting" || isLobbyOpenStatus(game.status)
                  ? "bg-green-100 text-green-700"
                  : game.status === "starting"
                    ? isCountdownUrgent(preStartRemaining)
                      ? "bg-red-100 text-red-700 animate-pulse"
                      : "bg-orange-100 text-orange-800"
                    : game.status === "countdown"
                      ? isCountdownUrgent(joinRemaining)
                        ? "bg-yellow-100 text-yellow-700"
                        : "bg-yellow-100 text-yellow-700"
                    : game.status === "running"
                      ? "bg-blue-100 text-blue-700"
                      : game.status === "completed"
                        ? "bg-gray-100 text-gray-700"
                        : game.status === "cancelled"
                          ? "bg-red-100 text-red-700"
                          : "bg-gray-100 text-gray-600"
              }`}
            >
              {game.status === "starting" ? "starting soon" : game.status.replace("_", " ")}
            </span>
            <p className="text-sm text-gray-500 mt-1 flex items-center justify-end gap-1 flex-wrap">
              <Users size={14} />
              {Number(game.players_joined ?? 0).toLocaleString()} /{" "}
              {Number(game.max_players ?? 0).toLocaleString()}
              {Number(game.joins_last_hour ?? 0) > 0 && (
                <span className="text-green-600 font-medium text-xs ml-1">
                  +{Number(game.joins_last_hour)} last hour
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="w-full bg-gray-200 rounded-full h-2 mb-4">
          <div
            className="bg-indigo-600 h-2 rounded-full transition-all"
            style={{ width: `${fillPercent}%` }}
          />
        </div>

        <LobbyPrizeSummary breakdown={prizeBreakdown} gameOrPlan={game} />

        {(getPlanPrizeModel(game) === "sampled" || getPlanPrizeModel(game) === "mega") && (
          <MegaDrawRulesCallout gameOrPlan={game} compact className="mb-4" />
        )}

        {isLobbyOpenStatus(game.status) && (
          <div className="mb-4">
            <CountdownDisplay
              seconds={joinRemaining}
              title={
                game.scheduled_draw_at
                  ? "Scheduled draw — join before deadline"
                  : "Join window — starts when all houses are full"
              }
              subtitle={`${Number(game.players_joined ?? 0).toLocaleString()} / ${Number(game.max_players ?? 0).toLocaleString()} joined${
                game.join_deadline_at
                  ? ` · ${formatCountdownHint(joinRemaining)} left · Draw ${formatDeadlineLabel(game.join_deadline_at)}`
                  : ""
              }`}
              size="medium"
            />
          </div>
        )}

        {game.status === "starting" && (
          <div className="mb-4">
            <CountdownDisplay
              seconds={preStartRemaining}
              title="All houses full — spin starting soon!"
              subtitle={`Game starts in ${formatCountdownHint(preStartRemaining ?? PRE_START_SECONDS)}`}
              size="medium"
            />
          </div>
        )}

        {isCancelled && (
          <p className="text-sm text-red-700 mb-4">
            {game.cancellation_reason || "Cancelled — stakes refunded."}
          </p>
        )}

        {houses.length > 0 &&
          (game.status === "waiting" ||
            isLobbyOpenStatus(game.status) ||
            game.status === "starting") && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mb-4">
            {houses.map((house) => (
              <div key={house.id} className="text-xs p-2 rounded-lg border bg-gray-50">
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{
                      backgroundColor: getHouseColorByNumber(house.house_number).color,
                    }}
                  />
                  <span className="font-medium truncate">
                    {formatHouseLabel(house.house_number)}
                  </span>
                </div>
                <span
                  className={
                    house.status === "closed" ? "text-red-600" : "text-gray-600"
                  }
                >
                  {house.current_players} / {house.max_players}
                  {house.status === "closed" && " · Full"}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          {canJoinGame(game) && !isAdmin() && (
            <button
              type="button"
              onClick={() => goJoinGame(game)}
              className="bg-indigo-600 text-white px-5 py-2 rounded-xl hover:bg-indigo-700 cursor-pointer"
            >
              Join — {formatNaira(game.entry_fee)}
            </button>
          )}
          <Link
            to={`/games/${game.id}`}
            className={`px-5 py-2 rounded-xl border ${
              isFinished
                ? isCancelled
                  ? "border-gray-300 text-gray-700 hover:bg-gray-50"
                  : "border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:border-indigo-400/50 dark:bg-indigo-950 dark:text-indigo-100 dark:hover:bg-indigo-800 dark:hover:text-white"
                : "border-gray-300 hover:bg-gray-50"
            }`}
          >
            {isCancelled ? "View details" : isFinished ? "View results" : "View game"}
          </Link>
          {isAdmin() &&
            (isLobbyOpenStatus(game.status) ||
              game.status === "waiting" ||
              game.status === "starting") && (
              <button
                onClick={() => openCancel(game)}
                className="px-5 py-2 rounded-xl border border-red-300 text-red-700 hover:bg-red-50"
              >
                Cancel game
              </button>
            )}
        </div>
      </div>
    );
  };

  if (loading && !hasLoadedOnceRef.current) {
    return <Loader text="Loading games..." />;
  }

  return (
    <div className="games-hub">
      <div className="hub-hero" style={{ paddingBottom: 16 }}>
        <p className="hub-hero-label">Play</p>
        <p className="text-xl font-bold">Game lobby</p>
        <p className="hub-hero-sub text-sm mt-1">
          {isAdmin()
            ? `Create lobbies at ${ALLOWED_GAME_ENTRY_FEES.map((fee) => formatNaira(fee)).join(", ")} stake.`
            : `Join open games and 2-player duels — stakes from ${formatNaira(DEFAULT_GAME_ENTRY_FEE)}.`}
        </p>
        {isAdmin() && (
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="mt-3 text-sm font-bold rounded-full px-4 py-2"
            style={{ background: "var(--gh-accent)", color: "var(--gh-accent-text)" }}
          >
            Create game
          </button>
        )}
      </div>

      <div className="games-hub-list">
      {error && !selectedGame && (
        <div className="hub-alert-error">{error}</div>
      )}

      {success && (
        <div className="hub-alert-success">{success}</div>
      )}

      {duelVisible && !isAdmin() && (
        <Link
          id="two-players-game"
          to="/two-man-spin"
          className="flex flex-wrap items-center gap-4 mb-6 rounded-2xl border p-5 transition"
          style={{
            borderColor: "var(--gh-card-border)",
            background: "var(--gh-surface)",
          }}
        >
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <Swords size={24} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-bold text-gray-900 dark:text-white">2-Players Game</p>
            <p className="text-sm text-gray-600 dark:text-slate-300 mt-0.5">
              Always open — pick your side, get matched instantly, winner takes 90% of the pot
              {duelStakes.length === 1
                ? ` (${formatNaira(duelStakes[0])} stake).`
                : "."}
            </p>
          </div>
          <span className="text-sm font-semibold text-indigo-700 dark:text-indigo-300 shrink-0">
            Play now →
          </span>
        </Link>
      )}

      {joinableGames.length > 0 && (
        <section className="mb-8">
          <h2 className="text-base font-bold mb-3" style={{ color: "var(--gh-text)" }}>
            Available to join
          </h2>
          <div className="space-y-3">
            {joinableGames.map((game) => renderHubLobbyCard(game, { emphasizeJoin: true }))}
          </div>
        </section>
      )}

      {ongoingGames.length > 0 && (
        <section className="mb-8">
          <h2 className="text-base font-bold mb-3" style={{ color: "var(--gh-text)" }}>
            In progress
          </h2>
          <div className="space-y-3">
            {ongoingGames.map((game) => renderHubLobbyCard(game))}
          </div>
        </section>
      )}

      {isAdmin() && lobbyCreatePlans.length > 0 && (
        <details className="mb-6 rounded-2xl border border-indigo-100 dark:border-slate-600 bg-white dark:bg-slate-800 shadow-sm group">
          <summary className="cursor-pointer list-none px-5 py-4 flex items-center justify-between gap-3 select-none">
            <div>
              <h2 className="text-base font-semibold text-gray-900 dark:text-slate-50">Game plans</h2>
              <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">
                Prize reference at {formatNaira(DEFAULT_GAME_ENTRY_FEE)} stake · {lobbyCreatePlans.length}{" "}
                lobby plan{lobbyCreatePlans.length === 1 ? "" : "s"} (2-Players duels are separate)
              </p>
            </div>
            <span className="text-xs font-medium text-indigo-600 dark:text-indigo-300 shrink-0 group-open:hidden">
              Show plans
            </span>
            <span className="text-xs font-medium text-indigo-600 dark:text-indigo-300 shrink-0 hidden group-open:inline">
              Hide
            </span>
          </summary>
          <div className="px-5 pb-5 pt-0 border-t border-gray-100 dark:border-slate-700">
            <p className="text-sm text-gray-500 dark:text-slate-300 mb-4 pt-4">
              Choose 200 / 500 / 1000 when you create a game; prizes scale with that stake.
            </p>
            <div className="space-y-6">
              {groupPlansByZone(lobbyCreatePlans).map(({ zone, plans: zonePlans }) => (
                <div key={zone}>
                  <h3 className="text-sm font-semibold text-indigo-900 dark:text-indigo-200 mb-2">
                    {zone}
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {zonePlans.map((plan) => {
                      const stageCount = getPlanStageCount(plan);
                      const stageConfigs = getPlanStageConfigs(plan);
                      const planPrizes = getPlanPrizeBreakdown(plan);

                      return (
                        <div
                          key={plan.id}
                          className="rounded-xl border border-gray-200 bg-gray-50/80 p-4 text-left text-sm dark:border-slate-500 dark:bg-slate-700/80 dark:text-slate-100"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold text-gray-900 dark:text-slate-50">
                              {Number(plan.max_players).toLocaleString()} players
                            </p>
                            <PlanPrizeModelBadge gameOrPlan={plan} />
                          </div>
                          <ul className="mt-3 space-y-2 text-gray-600 dark:text-slate-200 leading-relaxed">
                            <li>
                              {stageCount} stage{stageCount > 1 ? "s" : ""} · {plan.houses} colors
                            </li>
                            <li className="font-medium text-gray-800 dark:text-slate-100">
                              Full lobby pool: {formatNaira(planPrizes.pool)} at{" "}
                              {formatNaira(DEFAULT_GAME_ENTRY_FEE)} stake
                            </li>
                            <li className="text-indigo-900 dark:text-indigo-200 font-medium">
                              Winner prize: {formatNaira(planPrizes.winnerEach)} each (
                              {plan.winner_count} winners, {plan.winner_percentage}% pool)
                            </li>
                            {Number(plan.runner_up_count) > 0 && (
                              <li className="text-indigo-900 dark:text-indigo-200 font-medium">
                                Runner-up prize: {formatNaira(planPrizes.runnerEach)} each (
                                {plan.runner_up_count} places, {plan.runner_percentage}% pool)
                              </li>
                            )}
                            <li>
                              Platform fee: {plan.platform_percentage}% —{" "}
                              {formatNaira(planPrizes.platformAmount)} at full lobby
                            </li>
                            {(getPlanPrizeModel(plan) === "sampled" ||
                              getPlanPrizeModel(plan) === "mega") && (
                              <li className="text-amber-900 dark:text-amber-100 text-xs leading-snug">
                                <MegaDrawRulesCallout gameOrPlan={plan} compact />
                              </li>
                            )}
                            {getPlanPrizeModel(plan) === "shared" && (
                              <li className="text-emerald-900 dark:text-emerald-100 text-xs leading-snug">
                                {getQuickSharedWinRulesLine()}
                              </li>
                            )}
                            {stageConfigs.length > 0 && (
                              <li>
                                Houses per stage:{" "}
                                {stageConfigs.map((stage) => stage.houses).join(" → ")}
                              </li>
                            )}
                          </ul>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </details>
      )}

      <div className="space-y-8 mb-4">
        <section>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="text-base font-bold" style={{ color: "var(--gh-text)" }}>
              All live games
            </h2>
            {joinableGames.length === 0 && ongoingGames.length === 0 && (
              <p className="text-sm" style={{ color: "var(--gh-muted)" }}>
                No open lobbies right now.
                {duelVisible && !isAdmin() ? " Try 2-Players Game above." : ""}
              </p>
            )}
          </div>
          {activeGames.length === 0 ? (
            <div className="games-hub-empty">
              <p>Nothing live yet.</p>
              {isAdmin() && (
                <button type="button" className="games-hub-empty-cta" onClick={() => setShowCreate(true)}>
                  Create game
                </button>
              )}
            </div>
          ) : (
            <div className="grid gap-4">{activeGames.map(renderGameCard)}</div>
          )}
        </section>

        <section>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="text-base font-bold" style={{ color: "var(--gh-text)" }}>
              Recent results
              <span className="ml-2 text-xs font-normal text-gray-500">
                ({RECENT_PER_PAGE} per page)
              </span>
            </h2>
            <div className="flex flex-wrap items-center gap-3">
              {recentTotal > 0 && (
                <p className="text-sm text-gray-500">
                  {recentTotal} game{recentTotal === 1 ? "" : "s"} in the last{" "}
                  {LOBBY_RECENT_HOURS} hours
                </p>
              )}
              <Link
                to="/game-history"
                className="text-sm text-indigo-600 hover:underline"
              >
                View full history
              </Link>
            </div>
          </div>

          {recentLoading && recentGames.length === 0 ? (
            <div className="text-sm text-gray-500">Loading recent games...</div>
          ) : recentError && recentGames.length === 0 && activeGames.length === 0 ? (
            <div className="bg-red-50 border border-red-200 text-red-800 rounded-2xl p-6 text-sm">
              <p>{recentError}</p>
              <button
                type="button"
                onClick={() => fetchLobby(recentPage)}
                className="mt-3 underline"
              >
                Retry
              </button>
            </div>
          ) : recentGames.length === 0 ? (
            <div className="bg-white rounded-2xl shadow p-6 text-gray-500 text-sm">
              No finished games in the last {LOBBY_RECENT_HOURS} hours yet.
              {activeGames.length > 0
                ? " Live games above are still in progress."
                : isAdmin()
                  ? " Create a game to get started."
                  : (
                      <>
                        {" "}
                        <Link to="/game-history" className="text-indigo-600 hover:underline">
                          View your full game history
                        </Link>
                        .
                      </>
                    )}
            </div>
          ) : (
            <>
              <div className="grid gap-4">{recentGames.map(renderGameCard)}</div>

              {recentLastPage > 1 && (
                <div className="flex items-center justify-center gap-3 mt-6">
                  <button
                    type="button"
                    onClick={() => setRecentPage((page) => Math.max(1, page - 1))}
                    disabled={recentPage <= 1 || recentLoading}
                    className="px-4 py-2 rounded-lg border border-gray-300 text-sm disabled:opacity-50 hover:bg-gray-50"
                  >
                    Previous
                  </button>
                  <span className="text-sm text-gray-600">
                    Page {recentPage} of {recentLastPage}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setRecentPage((page) => Math.min(recentLastPage, page + 1))
                    }
                    disabled={recentPage >= recentLastPage || recentLoading}
                    className="px-4 py-2 rounded-lg border border-gray-300 text-sm disabled:opacity-50 hover:bg-gray-50"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
      </div>

      {selectedGame && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
          onClick={() => setSelectedGame(null)}
        >
          <div
            className="bg-white rounded-2xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-xl font-bold mb-1">Join {selectedGame.title}</h2>
            <p className="text-sm text-gray-500 mb-4">
              {(Number(selectedGame.stages) || 1) > 1
                ? "Pick your color for each stage. Stage 1 must have an open slot."
                : "Pick one color house — it must have an open slot."}
            </p>

            <LobbyPrizeSummary
              breakdown={getGamePrizeBreakdown(selectedGame, plans)}
              gameOrPlan={selectedGame}
            />

            <MegaDrawRulesCallout gameOrPlan={selectedGame} className="mb-4" />

            {error && (
              <div className="bg-red-100 text-red-700 p-3 rounded-lg mb-4 text-sm">
                <p>{error}</p>
                {joinNeedsFunding(error) && (
                  <Link
                    to="/wallet"
                    onClick={() => setSelectedGame(null)}
                    className="inline-flex mt-3 w-full items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                  >
                    Fund wallet — {formatNaira(selectedGame.entry_fee)} needed to join
                  </Link>
                )}
              </div>
            )}

            <ColorPathPicker
              stages={Number(selectedGame.stages) || 1}
              choices={houseChoices}
              onChange={setHouseChoices}
            />

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setSelectedGame(null)}
                className="flex-1 py-3 rounded-lg bg-gray-200 hover:bg-gray-300"
              >
                Cancel
              </button>
              <button
                onClick={submitJoin}
                disabled={joinLoading}
                className="flex-1 py-3 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 flex items-center justify-center min-h-[48px] disabled:opacity-60"
              >
                {joinLoading ? (
                  <LoaderCircle className="animate-spin" size={20} aria-hidden />
                ) : (
                  <>Confirm & Stake {formatNaira(selectedGame.entry_fee)}</>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {showCreate && (
        <div
          className="fixed inset-0 bg-black/50 flex items-start sm:items-center justify-center z-50 p-4 overflow-y-auto"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setShowCreate(false);
            }
          }}
        >
          <div
            className="bg-white dark:bg-slate-800 dark:text-slate-100 rounded-2xl w-full max-w-md my-auto max-h-[90vh] flex flex-col overflow-hidden shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 pt-6 pb-3 border-b border-gray-100 dark:border-slate-600">
              <h2 className="text-xl font-bold">Create Game</h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="text-gray-400 hover:text-gray-600 text-2xl leading-none"
                aria-label="Close"
              >
                &times;
              </button>
            </div>
            <form
              onSubmit={submitCreate}
              className="flex flex-col min-h-0 flex-1"
            >
              <div className="space-y-4 px-6 py-4 overflow-y-auto">
              <div className={`${lobbyCalloutPanelClass} px-4 py-3`}>
                <p className="text-xs font-semibold uppercase tracking-wide text-indigo-800 dark:text-indigo-200 mb-1">
                  Game title (automatic)
                </p>
                <p className="text-base font-semibold text-gray-900 dark:text-slate-50">
                  {generatedCreateTitle || "Select a plan and stake below"}
                </p>
                <p className="text-xs text-gray-600 dark:text-slate-300 mt-1.5">
                  Titles are generated so every lobby has a clear, consistent name.
                </p>
              </div>
              <select
                value={createForm.game_plan_id}
                onChange={(e) =>
                  setCreateForm({ ...createForm, game_plan_id: e.target.value })
                }
                className="w-full border border-gray-200 dark:border-slate-600 rounded-lg p-3 bg-white dark:bg-slate-900 dark:text-slate-100"
                required
                disabled={lobbyCreatePlans.length === 0}
              >
                <option value="">
                  {lobbyCreatePlans.length === 0 ? "No plans available" : "Select plan"}
                </option>
                {groupPlansByZone(lobbyCreatePlans).map(({ zone, plans: zonePlans }) => (
                  <optgroup key={zone} label={zone}>
                    {zonePlans.map((plan) => {
                      const stageCount = getPlanStageCount(plan);

                      return (
                        <option key={plan.id} value={plan.id}>
                          {Number(plan.max_players).toLocaleString()} players · {stageCount}{" "}
                          stage{stageCount > 1 ? "s" : ""} · {plan.winner_percentage}% winners
                        </option>
                      );
                    })}
                  </optgroup>
                ))}
              </select>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-slate-200 mb-1">
                  Entry stake
                </label>
                <select
                  value={String(createForm.entry_fee)}
                  onChange={(e) =>
                    setCreateForm({
                      ...createForm,
                      entry_fee: Number(e.target.value) || DEFAULT_GAME_ENTRY_FEE,
                    })
                  }
                  className="w-full border border-gray-200 dark:border-slate-600 rounded-lg p-3 bg-white dark:bg-slate-900 dark:text-slate-100"
                >
                  {ALLOWED_GAME_ENTRY_FEES.map((fee) => (
                    <option key={fee} value={fee}>
                      {formatNaira(fee)} per player
                    </option>
                  ))}
                </select>
                <p className="text-xs text-gray-600 dark:text-slate-300 mt-2 leading-relaxed">
                  Recommended: start with {formatNaira(DEFAULT_GAME_ENTRY_FEE)} while you grow
                  audience and trust. Higher stakes increase entry cost and winner payouts for
                  this lobby.
                </p>
              </div>

              {selectedPlan && requiresScheduledDraw(selectedPlan.max_players) && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-slate-200 mb-1">
                    Scheduled draw (required)
                  </label>
                  <input
                    type="datetime-local"
                    value={createForm.scheduled_draw_at}
                    min={getMinScheduledDrawDatetimeLocal(selectedPlan.max_players)}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, scheduled_draw_at: e.target.value })
                    }
                    className={`w-full border border-gray-200 dark:border-slate-600 rounded-lg p-3 bg-white dark:bg-slate-900 dark:text-slate-100 ${
                      scheduleTooSoon
                        ? "border-amber-400 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-500"
                        : ""
                    }`}
                    required
                  />
                  {scheduleGuidance && (
                    <p className="text-xs text-gray-600 mt-2 leading-relaxed">
                      Minimum <strong>{scheduleGuidance.minDays} days</strong> from now.
                      Recommended: <strong>{scheduleGuidance.label}</strong> for{" "}
                      {Number(selectedPlan.max_players).toLocaleString()} players to fill
                      or cancel with refunds.
                    </p>
                  )}
                  {scheduleTooSoon && scheduleGuidance && (
                    <p className="text-xs text-amber-800 mt-1">
                      This date is too soon — choose at least {scheduleGuidance.minDays} days
                      ahead.
                    </p>
                  )}
                </div>
              )}

              {selectedPlan && (
                <div className="flex flex-col gap-5">
                  <LobbyPrizeSummary
                    className="mb-0 shrink-0"
                    gameOrPlan={selectedPlan}
                    breakdown={getPlanPrizeBreakdown(
                      selectedPlan,
                      Number(createForm.entry_fee) || DEFAULT_GAME_ENTRY_FEE,
                    )}
                  />
                  <MegaDrawRulesCallout gameOrPlan={selectedPlan} className="shrink-0" />
                  <div
                    className={`${lobbyCalloutPanelClass} shrink-0 space-y-2.5 leading-relaxed`}
                  >
                    <p className="text-xs font-semibold uppercase tracking-wide text-indigo-800 dark:text-indigo-200">
                      Plan summary
                    </p>
                    <p>
                      {Number(selectedPlan.max_players).toLocaleString()} max players ·{" "}
                      {getPlanStageCount(selectedPlan)} stage
                      {getPlanStageCount(selectedPlan) > 1 ? "s" : ""} · {selectedPlan.houses}{" "}
                      colors
                    </p>
                    <p>
                      Winners: {selectedPlan.winner_count} ({selectedPlan.winner_percentage}
                      %)
                      {Number(selectedPlan.runner_up_count) > 0 &&
                        ` · Runner-ups: ${selectedPlan.runner_up_count} (${selectedPlan.runner_percentage}%)`}
                    </p>
                    <p>Platform: {selectedPlan.platform_percentage}%</p>
                    <p>
                      {requiresScheduledDraw(selectedPlan.max_players)
                        ? `Join window: until scheduled draw (min ${scheduleGuidance?.minDays ?? 14} days, recommended ${scheduleGuidance?.label ?? "14–21 days"})`
                        : `Join window: ${getJoinWindowLabel(selectedPlan.max_players)} to fill or cancel`}
                    </p>
                  </div>
                </div>
              )}

              <p className="text-sm text-gray-500 dark:text-slate-400">
                Game starts only when all houses are full, then a {PRE_START_SECONDS}s
                countdown runs before the spin. Unfilled lobbies are cancelled and refunded.
              </p>
              </div>
              <div className="flex gap-3 px-6 py-4 border-t border-gray-100 dark:border-slate-600 bg-white dark:bg-slate-800 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="flex-1 py-3 rounded-lg bg-gray-200 dark:bg-slate-700 dark:text-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createLoading || scheduleTooSoon || !selectedPlan}
                  className="flex-1 py-3 rounded-lg bg-indigo-600 text-white disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  {createLoading && (
                    <LoaderCircle className="animate-spin" size={18} />
                  )}
                  {createLoading ? "Creating..." : "Create"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={!!cancelTarget}
        title="Cancel this game?"
        message={
          cancelTarget
            ? `"${cancelTarget.title}" will be cancelled and all ${Number(
                cancelTarget.players_joined ?? 0,
              ).toLocaleString()} joined player(s) will be refunded their stake. This cannot be undone.`
            : ""
        }
        variant="reject"
        confirmLabel={cancelLoading ? "Cancelling..." : "Cancel game"}
        cancelLabel="Keep game"
        loading={cancelLoading}
        onConfirm={confirmCancel}
        onCancel={() => {
          if (!cancelLoading) {
            setCancelTarget(null);
            setCancelReason("");
          }
        }}
      >
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Reason (optional — shown to players)
        </label>
        <textarea
          value={cancelReason}
          onChange={(e) => setCancelReason(e.target.value)}
          rows={2}
          maxLength={255}
          placeholder="e.g. Scheduled draw postponed"
          className="w-full border rounded-lg p-2 text-sm"
        />
      </ConfirmModal>
    </div>
  );
}
