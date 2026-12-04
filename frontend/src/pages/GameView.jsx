import { useEffect, useRef, useState } from "react";
import { useParams, Link, useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { Ban, LoaderCircle, Music, Trash2 } from "lucide-react";
import api from "../api/axios";
import { getWithRetry } from "../api/fetchWithRetry";
import Loader from "../components/Loader";
import CountdownDisplay from "../components/CountdownDisplay";
import ConfirmModal from "../components/ConfirmModal";
import SpinnerWheel from "../components/SpinnerWheel";
import GameChatPanel from "../components/GameChatPanel";
import GameFlauntShare from "../components/GameFlauntShare";
import WinShareActions from "../components/WinShareActions";
import WinnerCelebration from "../components/WinnerCelebration";
import {
  formatCountdownHint,
  formatHouseLabel,
  formatNaira,
  getHouseColorByNumber,
  isAdmin,
  MIN_CATCHUP_SPIN_MS,
  RECENT_SPIN_CATCHUP_MS,
  SPIN_DURATION_MS,
} from "../utils/gameConstants";
import {
  formatDeadlineLabel,
  getJoinDeadlineRemaining,
  getPersonalResultMessage,
  getPreStartRemaining,
  getPublicDrawHeadline,
  getGameHouseSlots,
  getStageOneHouses,
  canonicalizeMegaGameHouseSlots,
  getWheelHousesForStage,
  playerOnWinningHouse,
  resolveShareWinAmount,
  shouldShowFlauntColor,
  shouldShowShareWin,
  isLargeMegaDraw,
  isLobbyOpenStatus,
  isMegaLotteryGame,
  isRoomLotteryGame,
  isQuickSharedWinGame,
  isSampledWinnerDrawGame,
  getRoomLotteryRulesLine,
  getQuickSharedWinRulesLine,
  shouldShowPrizeModelRulesCallout,
  isGameFull,
  isDuelGame,
  canJoinGame,
  isHouseSlotJoinable,
  countColorsWithPlayers,
  formatLobbyColorProgressSnippet,
  formatWheelLobbyColorLine,
  inferLobbySeatsPerColor,
  usesMultiSeatColorLobby,
  getPlanPrizeModel,
} from "../utils/gameHelpers";
import { stageOneHouseFromPlayer, stageOneHousesFromPlayers } from "../utils/playerSeats";
import MegaDrawRulesCallout from "../components/MegaDrawRulesCallout";
import PlanPrizeModelBadge from "../components/PlanPrizeModelBadge";
import ColorPathPicker from "../components/ColorPathPicker";
import MultiSeatJoinPanel from "../components/MultiSeatJoinPanel";
import DuelColorJoinPicker from "../components/game/DuelColorJoinPicker";
import { hapticSuccess } from "../utils/haptics";
import { useLiveDrawAcknowledgement } from "../hooks/useLiveDrawAcknowledgement";
import { useCountdownBeeps } from "../hooks/useCountdownBeeps";
import { useElementWidth } from "../hooks/useElementWidth";
import { usePageVisible } from "../hooks/usePageVisible";
import {
  isBackgroundAmbienceEnabled,
  setBackgroundAmbienceEnabled,
  startSpinSound,
  stopSpinSound,
  playRevealChime,
  preloadGameSounds,
  unlockGameAudio,
  startBackgroundAmbience,
  stopBackgroundAmbience,
} from "../utils/gameSounds";
import { dispatchWalletBalanceRefresh } from "../utils/walletBalance";
import { cacheDuelLobbyColors } from "../utils/duelLobbyColorCache";
import { isCelebrationSeen } from "../utils/celebrationAckStorage";
import {
  isGameRoundBannerAcknowledged,
  isGameRoundModalAcknowledged,
  markGameRoundBannerAcknowledged,
  markGameRoundModalAcknowledged,
} from "../utils/gameRoundResultAckStorage";
import {
  getDuelPickerDisplayHouses,
  getDuelSpinnerDisplayHouses,
  hydrateDuelGameColors,
} from "../utils/duelDisplayColors";

/** Client spin length when server `spun_at` is missing (catch-up only). */
const SPIN_FALLBACK_MS = SPIN_DURATION_MS;
/** Brief wheel launch before the winning slice is fed into the landing animation. */
const WHEEL_WINNER_REVEAL_MS = 220;
/** Don't flash "Launching spin…" until the server has had a beat to respond. */
const LAUNCHING_SPIN_UI_DELAY_MS = 380;

function playerEarnedPersonalWin(game, myPlayer, winningHouse) {
  if (!myPlayer) {
    return false;
  }

  if (myPlayer.result === "winner" || myPlayer.result === "runner_up") {
    return true;
  }

  if (myPlayer.result === "eliminated") {
    return false;
  }

  if (isSampledWinnerDrawGame(game)) {
    return false;
  }

  if (winningHouse && playerOnWinningHouse(myPlayer, winningHouse)) {
    if (isDuelGame(game) || Number(game?.stages ?? 1) <= 1) {
      return true;
    }
  }

  return false;
}

function personalWinCelebrationIntensity(game, myPlayer, { isAdminUser, winningHouse }) {
  if (isAdminUser) {
    return "stage_winner";
  }

  if (!myPlayer) {
    return "spectator";
  }

  if (!playerEarnedPersonalWin(game, myPlayer, winningHouse)) {
    return null;
  }

  if (myPlayer.result === "runner_up") {
    return "runner_up";
  }

  return "winner";
}

function shouldPlayPersonalRevealChime(game, myPlayer, { isAdminUser, winningHouse }) {
  if (isAdminUser) {
    return true;
  }

  return playerEarnedPersonalWin(game, myPlayer, winningHouse);
}

function normalizeGameApiPayload(payload) {
  if (!payload?.game) {
    return payload;
  }

  let game = payload.game;
  const slots = game.house_slots ?? game.houseSlots;

  if (slots && !game.house_slots) {
    game = { ...game, house_slots: slots };
  }

  game = hydrateDuelGameColors(game);
  game = canonicalizeMegaGameHouseSlots(game);

  if (isDuelGame(game) && game.id != null) {
    const colors = getGameHouseSlots(game)
      .filter((h) => Number(h.stage ?? 1) === 1)
      .map((slot) => ({
        house_number: slot.house_number,
        name: slot.house_name ?? slot.name,
        color: slot.color,
      }));

    if (colors.length >= 2) {
      cacheDuelLobbyColors(game.id, colors);
    }
  }

  return { ...payload, game };
}

function mergeGameViewPayload(prev, incoming) {
  const next = normalizeGameApiPayload(incoming);

  if (!prev?.game || !next?.game) {
    return next;
  }

  const prevSlots = getGameHouseSlots(prev.game);
  const nextSlots = getGameHouseSlots(next.game);

  if (Number(prev.game.id) !== Number(next.game.id)) {
    return next;
  }

  if (
    isDuelGame(next.game) &&
    prevSlots.length >= 2 &&
    nextSlots.length < 2
  ) {
    return {
      ...next,
      game: { ...next.game, house_slots: prevSlots },
    };
  }

  if (
    !isDuelGame(next.game) &&
    prevSlots.length > 0 &&
    nextSlots.length === 0
  ) {
    return {
      ...next,
      game: canonicalizeMegaGameHouseSlots({
        ...next.game,
        house_slots: prevSlots,
      }),
    };
  }

  return next;
}

export default function GameView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [showDelete, setShowDelete] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [showCancel, setShowCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelLoading, setCancelLoading] = useState(false);
  const [cancelError, setCancelError] = useState("");
  const [isSpinning, setIsSpinning] = useState(false);
  const [resultsRevealed, setResultsRevealed] = useState(false);
  const [spinEndsAt, setSpinEndsAt] = useState(null);
  const [spinLandingMs, setSpinLandingMs] = useState(6000);
  const [spinTotalMs, setSpinTotalMs] = useState(12_000);
  const [spinTimelineStartMs, setSpinTimelineStartMs] = useState(null);
  const [spinTimelineEndMs, setSpinTimelineEndMs] = useState(null);
  const [wheelWinnerAllowed, setWheelWinnerAllowed] = useState(false);
  const [countdownSeconds, setCountdownSeconds] = useState(0);
  const [ambienceOn, setAmbienceOn] = useState(isBackgroundAmbienceEnabled);
  const [loadState, setLoadState] = useState("loading");
  /** True after this visit runs a live spin animation (state so reveal UI re-renders). */
  const [liveDrawWatched, setLiveDrawWatched] = useState(false);
  const [joinPanelOpen, setJoinPanelOpen] = useState(false);
  const [duelJoinHouse, setDuelJoinHouse] = useState(null);
  const [megaHouseChoices, setMegaHouseChoices] = useState({ "1": 1 });
  const [joinLoading, setJoinLoading] = useState(false);
  const [joinError, setJoinError] = useState("");
  const [showLaunchingSpinUi, setShowLaunchingSpinUi] = useState(false);
  const spinStartedRef = useRef(false);
  const spinRoundRef = useRef(null);
  const spinEndsAtRef = useRef(null);
  const revealTimeoutRef = useRef(null);
  const lastClapKeyRef = useRef(null);
  const prevPreStartRef = useRef(null);
  /** True only when this page session actually ran the spin animation live. */
  const liveSpinSessionRef = useRef(false);
  const lastAnimatedRoundRef = useRef(null);
  const completedWalletSyncRef = useRef(null);
  const fetchInFlightRef = useRef(null);
  const nudgeInFlightRef = useRef(false);
  const wheelContainerRef = useRef(null);
  const abortRef = useRef(null);
  const backgroundRetryRef = useRef(null);
  const wheelRevealTimeoutRef = useRef(null);
  const spinDelayTimeoutRef = useRef(null);
  const spinFinishGuardRef = useRef(false);
  const pageVisible = usePageVisible();
  const wheelSize = useElementWidth(wheelContainerRef, { min: 200, max: 256 });

  const clearBackgroundRetry = () => {
    if (backgroundRetryRef.current) {
      clearTimeout(backgroundRetryRef.current);
      backgroundRetryRef.current = null;
    }
  };

  const scheduleBackgroundRetry = () => {
    clearBackgroundRetry();

    backgroundRetryRef.current = setTimeout(() => {
      backgroundRetryRef.current = null;
      fetchGame({ priority: true });
    }, 4000);
  };

  const fetchGame = async ({ silent = false, nudge = false, priority = false } = {}) => {
    if (silent && !nudge && !priority && fetchInFlightRef.current) {
      return fetchInFlightRef.current;
    }

    if (nudge && nudgeInFlightRef.current) {
      return;
    }

    const isPoll = silent && !nudge && !priority;
    const headers = {};

    if (isPoll) {
      headers["X-SpinLuck-Poll"] = "1";
    }

    if (nudge) {
      headers["X-SpinLuck-Nudge"] = "1";
    }

    const timeout = nudge ? 90000 : isPoll ? 25000 : 45000;

    const runRequest = (signal) =>
      api
        .get(`/games/${id}`, {
          timeout,
          headers: Object.keys(headers).length > 0 ? headers : undefined,
          signal,
        })
        .then((res) => res.data);

    if (!silent) {
      setLoadState("loading");
    }

    const promise = (async () => {
      if (nudge) {
        nudgeInFlightRef.current = true;
      }

      try {
        const payload = isPoll
          ? await runRequest(undefined)
          : nudge
            ? await runRequest(undefined)
            : await getWithRetry((signal) => runRequest(signal), {
                maxAttempts: priority ? 4 : 8,
                signal: abortRef.current?.signal,
              });

        setData((prev) => mergeGameViewPayload(prev, payload));
        setLoadState("ready");
        clearBackgroundRetry();
      } catch (err) {
        if (
          err.name === "AbortError" ||
          err.name === "CanceledError" ||
          abortRef.current?.signal.aborted
        ) {
          return;
        }

        console.error(err);

        if (silent) {
          return;
        }

        if (err.response?.status === 404) {
          setData(null);
          setLoadState("not_found");
          clearBackgroundRetry();
          return;
        }

        setLoadState("loading");
        scheduleBackgroundRetry();
      } finally {
        if (nudge) {
          nudgeInFlightRef.current = false;
        }
      }
    })();

    if (isPoll) {
      fetchInFlightRef.current = promise;
      promise.finally(() => {
        if (fetchInFlightRef.current === promise) {
          fetchInFlightRef.current = null;
        }
      });
    }

    return promise;
  };

  const game = data?.game;
  const latestRound = game?.rounds?.[game.rounds.length - 1];
  const latestRoundId = latestRound?.id;

  useLiveDrawAcknowledgement({
    game,
    myPlayer: data?.my_player ?? null,
    latestRoundId,
    resultsRevealed,
    isSpinning,
    liveDrawWatched,
  });

  useCountdownBeeps(
    (isLobbyOpenStatus(game?.status) || game?.status === "starting") && !isSpinning,
    () => {
      if (!game) return 999;

      if (game.status === "starting") {
        return getPreStartRemaining(game);
      }

      return getJoinDeadlineRemaining(game);
    },
  );

  const clearRevealTimeout = () => {
    if (revealTimeoutRef.current) {
      clearTimeout(revealTimeoutRef.current);
      revealTimeoutRef.current = null;
    }
  };

  const finishSpin = () => {
    if (spinFinishGuardRef.current) {
      return;
    }

    spinFinishGuardRef.current = true;
    clearRevealTimeout();
    setIsSpinning(false);
    stopSpinSound();

    fetchGame({ silent: true, nudge: true }).finally(() => {
      setResultsRevealed(true);
    });

    window.setTimeout(() => {
      fetchGame({ silent: true });
      dispatchWalletBalanceRefresh();
    }, 1200);
  };

  const beginSpinSequence = (endsAt, { spunAtMs = null } = {}) => {
    liveSpinSessionRef.current = true;
    setLiveDrawWatched(true);
    clearRevealTimeout();

    const now = Date.now();
    const serverSynced = spunAtMs != null && Number.isFinite(spunAtMs);
    let endMs = serverSynced ? spunAtMs + SPIN_DURATION_MS : endsAt;

    if (!serverSynced) {
      if (endMs - now <= 0) {
        endMs = now + Math.max(MIN_CATCHUP_SPIN_MS, SPIN_FALLBACK_MS);
      } else if (endMs - now > SPIN_DURATION_MS + 5000) {
        endMs = now + SPIN_DURATION_MS;
      }
    }

    let remaining = Math.max(0, endMs - now);

    if (serverSynced && remaining < MIN_CATCHUP_SPIN_MS) {
      endMs = now + MIN_CATCHUP_SPIN_MS;
      remaining = MIN_CATCHUP_SPIN_MS;
    }

    const playMs = Math.max(
      MIN_CATCHUP_SPIN_MS,
      serverSynced ? remaining : Math.max(remaining, MIN_CATCHUP_SPIN_MS),
    );
    const visualEndMs = now + playMs;

    spinEndsAtRef.current = visualEndMs;
    setSpinEndsAt(visualEndMs);
    setSpinTimelineStartMs(now);
    setSpinTimelineEndMs(visualEndMs);

    const landingMs = Math.max(7500, Math.min(11_500, Math.floor(playMs * 0.88)));
    setSpinLandingMs(landingMs);
    setSpinTotalMs(Math.max(playMs, SPIN_DURATION_MS));
    setWheelWinnerAllowed(false);
    spinFinishGuardRef.current = false;

    if (wheelRevealTimeoutRef.current) {
      clearTimeout(wheelRevealTimeoutRef.current);
      wheelRevealTimeoutRef.current = null;
    }

    wheelRevealTimeoutRef.current = setTimeout(() => {
      wheelRevealTimeoutRef.current = null;
      setWheelWinnerAllowed(true);
    }, WHEEL_WINNER_REVEAL_MS);

    setIsSpinning(true);
    setResultsRevealed(false);

    startSpinSound();

    // Safety net only — normal end is onSpinSettled when the wheel animation finishes.
    revealTimeoutRef.current = setTimeout(() => {
      finishSpin();
    }, playMs + 3500);
  };

  const handleWheelSpinSettled = () => {
    window.setTimeout(() => {
      finishSpin();
    }, 60);
  };

  useEffect(() => {
    // Reset all per-game state so a newly opened game replays the full
    // spin -> reveal -> celebration sequence (component is reused across ids).
    clearRevealTimeout();
    stopSpinSound();
    spinStartedRef.current = false;
    spinRoundRef.current = null;
    spinEndsAtRef.current = null;
    lastClapKeyRef.current = null;
    prevPreStartRef.current = null;
    liveSpinSessionRef.current = false;
    spinFinishGuardRef.current = false;
    setLiveDrawWatched(false);
    lastAnimatedRoundRef.current = null;
    completedWalletSyncRef.current = null;
    setIsSpinning(false);
    setResultsRevealed(false);
    setSpinEndsAt(null);
    setSpinLandingMs(6000);
    setSpinTotalMs(12_000);
    setSpinTimelineStartMs(null);
    setSpinTimelineEndMs(null);
    setWheelWinnerAllowed(false);
    if (wheelRevealTimeoutRef.current) {
      clearTimeout(wheelRevealTimeoutRef.current);
      wheelRevealTimeoutRef.current = null;
    }
    if (spinDelayTimeoutRef.current) {
      clearTimeout(spinDelayTimeoutRef.current);
      spinDelayTimeoutRef.current = null;
    }
    setLoadState("loading");
    setData(null);

    const seed = location.state?.seedGamePayload;

    if (seed?.game && String(seed.game.id) === String(id)) {
      const seededGame = hydrateDuelGameColors(seed.game);
      const duelColors =
        seed.game.duel_colors ??
        seededGame.duel_colors ??
        seededGame.house_slots ??
        seededGame.houseSlots;

      if (seededGame.id && Array.isArray(duelColors) && duelColors.length >= 2) {
        cacheDuelLobbyColors(
          seededGame.id,
          duelColors.map((entry) => ({
            house_number: entry.house_number ?? entry.number,
            name: entry.name ?? entry.house_name,
            color: entry.color,
          })),
        );
      }

      setData(
        mergeGameViewPayload(null, {
          game: seededGame,
          my_player: seed.my_player ?? null,
        }),
      );
      setLoadState("ready");
      navigate(location.pathname, { replace: true, state: {} });
    }

    abortRef.current?.abort();
    abortRef.current = new AbortController();
    clearBackgroundRetry();

    preloadGameSounds();
    unlockGameAudio();
    fetchGame();

    return () => {
      abortRef.current?.abort();
      clearBackgroundRetry();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (!game || !pageVisible || loadState !== "ready") return;

    // Finished games are static — polling only hammers the dev API server.
    if (game.status === "completed" || game.status === "cancelled") {
      return;
    }

    const preStartRemaining = getPreStartRemaining(game);
    const roundForStage = (game.rounds ?? []).some(
      (round) => Number(round.stage) === Number(game.current_stage ?? 1),
    );
    const awaitingStageRound = game.status === "running" && !roundForStage;
    const preStartImminent =
      game.status === "starting" && preStartRemaining <= 5;

    const nearDeadline =
      isLobbyOpenStatus(game.status) && getJoinDeadlineRemaining(game) <= 30;
    const preStartSoon =
      game.status === "starting" && preStartRemaining <= 30;

    const pollMs =
      awaitingStageRound || preStartImminent
        ? 400
        : nearDeadline || preStartSoon || isSpinning
          ? 3500
        : game.status === "running" || game.status === "starting"
            ? 3000
            : 5000;

    const interval = setInterval(() => {
      const preStartRemaining = getPreStartRemaining(game);
      const hasStageRound = (game.rounds ?? []).some(
        (round) => Number(round.stage) === Number(game.current_stage ?? 1),
      );
      const needsEngineNudge =
        (game.status === "starting" && preStartRemaining <= 0) ||
        (game.status === "running" && !hasStageRound);

      fetchGame({ silent: true, nudge: needsEngineNudge });
    }, pollMs);

    return () => clearInterval(interval);
  }, [
    id,
    pageVisible,
    loadState,
    game?.status,
    isSpinning,
    game?.join_deadline_at,
    game?.starts_at,
    game?.players_joined,
    game?.current_stage,
    game?.rounds?.length,
    latestRoundId,
  ]);

  // Keep nudging the engine while the spinner is waiting to launch.
  useEffect(() => {
    if (!game || loadState !== "ready" || !pageVisible) return;

    const preStartRemaining = getPreStartRemaining(game);
    const hasStageRound = (game.rounds ?? []).some(
      (round) => Number(round.stage) === Number(game.current_stage ?? 1),
    );
    const needsEngineNudge =
      (game.status === "starting" && preStartRemaining <= 0) ||
      (game.status === "running" && !hasStageRound);

    if (!needsEngineNudge) return;

    fetchGame({ silent: true, nudge: true });

    const pollMs =
      game.status === "running" &&
      !(game.rounds ?? []).some(
        (round) => Number(round.stage) === Number(game.current_stage ?? 1),
      )
        ? 350
        : 4000;

    const interval = setInterval(() => {
      fetchGame({ silent: true, nudge: true });
    }, pollMs);

    return () => clearInterval(interval);
  }, [
    game?.status,
    game?.starts_at,
    game?.current_stage,
    game?.rounds?.length,
    loadState,
    pageVisible,
    countdownSeconds,
  ]);

  // Fire the engine the instant pre-start hits zero — don't wait for the poll tick.
  useEffect(() => {
    if (!game || game.status !== "starting") {
      prevPreStartRef.current = null;
      return;
    }

    const remaining = getPreStartRemaining(game);

    if (remaining <= 0 && prevPreStartRef.current !== 0) {
      fetchGame({ silent: true, nudge: true });
    }

    prevPreStartRef.current = remaining;
  }, [game?.status, game?.starts_at, countdownSeconds]);

  // Winner clap when results appear without a live spin (e.g. reopening a finished game).
  useEffect(() => {
    if (
      isSpinning ||
      !resultsRevealed ||
      !game ||
      !latestRound ||
      liveSpinSessionRef.current
    ) {
      return;
    }

    const myPlayer = data?.my_player;
    const roundWinner = latestRound?.house ?? null;
    const winningHouseForChime = roundWinner
      ? getWheelHousesForStage(game, latestRound.stage).find(
          (house) =>
            Number(house.id) === Number(roundWinner.id) ||
            Number(house.house_number) === Number(roundWinner.house_number),
        ) ?? roundWinner
      : null;

    const adminUser = isAdmin();
    let shouldClap = false;
    let key = `${latestRound.id}-`;

    if (adminUser) {
      shouldClap = true;
      key += "admin";
    } else if (myPlayer?.result === "winner" || myPlayer?.result === "runner_up") {
      shouldClap = true;
      key += `${myPlayer.result}-${myPlayer.id}`;
    } else if (
      myPlayer &&
      shouldPlayPersonalRevealChime(game, myPlayer, {
        isAdminUser: false,
        winningHouse: winningHouseForChime,
      })
    ) {
      shouldClap = true;
      key += `celebrate-${myPlayer.id}`;
    }

    if (!shouldClap || lastClapKeyRef.current === key) {
      return;
    }

    lastClapKeyRef.current = key;
    void playRevealChime();
  }, [
    isSpinning,
    resultsRevealed,
    game,
    data?.my_player,
    data?.my_player?.result,
    data?.my_player?.id,
    latestRoundId,
    latestRound?.house,
    latestRound?.stage,
  ]);

  useEffect(() => {
    if (!game) return;

    const tick = () => {
      if (game.status === "starting") {
        setCountdownSeconds(getPreStartRemaining(game));
      } else if (isLobbyOpenStatus(game.status)) {
        setCountdownSeconds(getJoinDeadlineRemaining(game));
      } else {
        setCountdownSeconds(0);
      }
    };

    tick();

    const timer = setInterval(tick, 250);

    return () => clearInterval(timer);
  }, [
    game?.status,
    game?.join_deadline_at,
    game?.starts_at,
    game?.id,
  ]);

  useEffect(() => {
    if (!game) return;

    if (latestRoundId && spinRoundRef.current !== latestRoundId) {
      spinRoundRef.current = latestRoundId;

      if (
        lastAnimatedRoundRef.current !== latestRoundId &&
        !liveSpinSessionRef.current
      ) {
        spinStartedRef.current = false;
        setResultsRevealed(false);
        setIsSpinning(false);
      }
    }

    if (game.status === "cancelled") {
      spinStartedRef.current = false;
      clearRevealTimeout();
      setIsSpinning(false);
      setResultsRevealed(false);
      stopSpinSound();
      return;
    }

    const roundHasWinner = Boolean(latestRound?.house);
    const spunAt = latestRound?.spun_at
      ? new Date(latestRound.spun_at).getTime()
      : null;
    const spinAgeMs = spunAt ? Date.now() - spunAt : null;
    const spinIsRecent =
      spinAgeMs != null && spinAgeMs < RECENT_SPIN_CATCHUP_MS;
    const withinServerSpinWindow =
      spunAt != null && Date.now() < spunAt + SPIN_DURATION_MS;

    const instantRevealOldGame =
      game.status === "completed" &&
      roundHasWinner &&
      lastAnimatedRoundRef.current === latestRoundId;

    if (instantRevealOldGame) {
      spinStartedRef.current = true;
      clearRevealTimeout();
      setIsSpinning(false);
      setResultsRevealed(true);
      stopSpinSound();
      return;
    }

    const shouldAnimateRound =
      roundHasWinner &&
      lastAnimatedRoundRef.current !== latestRoundId &&
      !spinStartedRef.current &&
      (game.status === "running" ||
        game.status === "starting" ||
        (game.status === "completed" && spinIsRecent) ||
        withinServerSpinWindow);

    if (shouldAnimateRound) {
        spinStartedRef.current = true;
      lastAnimatedRoundRef.current = latestRoundId;

      const endsAt = withinServerSpinWindow
        ? spunAt + SPIN_DURATION_MS
        : Date.now() + MIN_CATCHUP_SPIN_MS;

      beginSpinSequence(endsAt, { spunAtMs: spunAt });

        return;
      }

    if (
      roundHasWinner &&
      lastAnimatedRoundRef.current !== latestRoundId &&
      game.status === "completed" &&
      !spinIsRecent
    ) {
      lastAnimatedRoundRef.current = latestRoundId;
      spinStartedRef.current = true;
      clearRevealTimeout();
      setIsSpinning(false);
      setResultsRevealed(true);
      stopSpinSound();
      return;
    }

    if (spinStartedRef.current || !roundHasWinner) {
      return;
    }

    if (
      withinServerSpinWindow &&
      !liveSpinSessionRef.current &&
      game.status !== "completed" &&
      game.status !== "cancelled"
    ) {
      spinStartedRef.current = true;
      lastAnimatedRoundRef.current = latestRoundId;
      beginSpinSequence(spunAt + SPIN_DURATION_MS, { spunAtMs: spunAt });
    }
  }, [
    game?.id,
    game?.status,
    latestRoundId,
    latestRound?.spun_at,
    latestRound?.house,
  ]);

  useEffect(() => {
    if (!game || !liveDrawWatched || !resultsRevealed || isSpinning) {
      return;
    }

    if (game.status === "completed" || game.status === "cancelled") {
      return;
    }

    const interval = setInterval(() => {
      fetchGame({ silent: true, nudge: true });
    }, 4000);

    return () => clearInterval(interval);
  }, [game?.id, game?.status, liveDrawWatched, resultsRevealed, isSpinning]);

  useEffect(() => {
    const myPlayer = data?.my_player;

    if (!game?.id || !latestRoundId || !myPlayer?.id) {
      return;
    }

    if (game.status !== "completed" || !resultsRevealed) {
      return;
    }

    if (
      isGameRoundModalAcknowledged(game.id, latestRoundId, myPlayer.id) ||
      isCelebrationSeen(myPlayer.id)
    ) {
      markGameRoundModalAcknowledged(game.id, latestRoundId, myPlayer.id);
    }
  }, [
    game?.id,
    game?.status,
    latestRoundId,
    resultsRevealed,
    data?.my_player?.id,
  ]);

  const handlePersonalCelebrationShown = () => {
    if (!game?.id || !latestRoundId || !data?.my_player?.id) {
      return;
    }

    markGameRoundBannerAcknowledged(game.id, latestRoundId, data.my_player.id);
  };

  useEffect(() => {
    if (!game) {
      setShowLaunchingSpinUi(false);
      return;
    }

    const roundForStage = (game.rounds ?? []).some(
      (round) => Number(round.stage) === Number(game.current_stage ?? 1),
    );
    const waitingForRound =
      !isSpinning &&
      !resultsRevealed &&
      game.status !== "cancelled" &&
      ((game.status === "running" && !roundForStage) ||
        (game.status === "starting" && countdownSeconds <= 0));

    if (!waitingForRound) {
      setShowLaunchingSpinUi(false);
      return;
    }

    const timer = window.setTimeout(() => {
      setShowLaunchingSpinUi(true);
    }, LAUNCHING_SPIN_UI_DELAY_MS);

    return () => {
      window.clearTimeout(timer);
      setShowLaunchingSpinUi(false);
    };
  }, [
    game?.id,
    game?.status,
    game?.current_stage,
    game?.rounds?.length,
    isSpinning,
    resultsRevealed,
    countdownSeconds,
  ]);

  useEffect(() => {
    if (!game || game.status !== "completed") {
      return;
    }

    if (!liveDrawWatched) {
      return;
    }

    if (completedWalletSyncRef.current === game.id) {
      return;
    }

    completedWalletSyncRef.current = game.id;

    fetchGame({ silent: true });
    dispatchWalletBalanceRefresh();
  }, [game?.id, game?.status, liveDrawWatched]);

  useEffect(() => {
    return () => {
      clearRevealTimeout();
      if (wheelRevealTimeoutRef.current) {
        clearTimeout(wheelRevealTimeoutRef.current);
        wheelRevealTimeoutRef.current = null;
      }
      stopSpinSound();
      stopBackgroundAmbience();
    };
  }, []);

  useEffect(() => {
    if (ambienceOn) {
      startBackgroundAmbience();
    } else {
      stopBackgroundAmbience();
    }
  }, [ambienceOn]);

  useEffect(() => {
    if (loadState !== "ready" || !game) {
      return;
    }

    const myPlayer = data?.my_player;

    if (searchParams.get("join") !== "1") {
      return;
    }

    const seatGame = {
      ...game,
      my_seat_count: data?.multi_seat?.count ?? game.my_seat_count,
      allow_multi_seat: game.allow_multi_seat,
    };

    if (!canJoinGame(seatGame) || isAdmin()) {
      setSearchParams({}, { replace: true });
      return;
    }

    setJoinPanelOpen(true);

    if (isDuelGame(game)) {
      const openSlot = getStageOneHouses(game).find(isHouseSlotJoinable);
      setDuelJoinHouse(openSlot ? Number(openSlot.house_number) : null);
    } else {
      const stageCount = Number(game.stages) || 1;
      const initial = {};

      for (let s = 1; s <= stageCount; s++) {
        initial[String(s)] = 1;
      }

      setMegaHouseChoices(initial);
    }

    setSearchParams({}, { replace: true });

    window.requestAnimationFrame(() => {
      document.getElementById("join-game-panel")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }, [loadState, game, data?.my_player, searchParams, setSearchParams]);

  const postGameJoin = async (houseChoices) => {
    if (!game || joinLoading) {
      return;
    }

    unlockGameAudio();
    setJoinLoading(true);
    setJoinError("");

    try {
      await api.post("/games/join", {
        game_id: game.id,
        house_choices: houseChoices,
      });

      hapticSuccess();
      dispatchWalletBalanceRefresh();
      setJoinPanelOpen(false);
      await fetchGame({ priority: true });
    } catch (err) {
      setJoinError(err.response?.data?.message || "Failed to join game");
    } finally {
      setJoinLoading(false);
    }
  };

  const submitGameJoin = async () => {
    const houseChoices = isDuelGame(game)
      ? { 1: duelJoinHouse, "1": duelJoinHouse }
      : megaHouseChoices;

    await postGameJoin(houseChoices);
  };

  const stakeStageOneHouse = async (houseNumber) => {
    const choices = { 1: houseNumber, "1": houseNumber };
    await postGameJoin(choices);
  };

  if (loadState === "loading") {
    return <Loader text="Loading game..." />;
  }

  if (loadState === "not_found" || !game) {
    return (
      <div className="text-center py-20">
        <p className="text-gray-500">Game not found.</p>
        <div className="mt-4">
          <Link to="/game-lobby" className="text-indigo-600 hover:underline">
            Back to lobby
          </Link>
        </div>
      </div>
    );
  }

  const { my_player: myPlayer, my_players: myPlayers = [], multi_seat: multiSeatMeta } = data ?? {};
  const myPlayerSeats = myPlayers?.length ? myPlayers : myPlayer ? [myPlayer] : [];
  const myStageOneColors = stageOneHousesFromPlayers(myPlayerSeats);
  const stageCount = Number(game.stages) || 1;
  const duelGame = isDuelGame(game);
  const joinGameSnapshot = {
    ...game,
    my_seat_count: multiSeatMeta?.count ?? game.my_seat_count,
    allow_multi_seat: game.allow_multi_seat ?? multiSeatMeta?.enabled,
  };
  const multiSeatJoinUi =
    !duelGame && joinGameSnapshot.allow_multi_seat && stageCount === 1;
  const multiSeatPathUi =
    !duelGame && joinGameSnapshot.allow_multi_seat && stageCount > 1;
  const wheelStage = latestRound?.stage ?? game.current_stage ?? 1;
  const wheelHouses = getWheelHousesForStage(game, wheelStage);
  const duelPickerHouses =
    duelGame && wheelHouses.length === 2 ? getDuelPickerDisplayHouses(game) : [];
  const spinnerHouses =
    duelGame && wheelHouses.length === 2
      ? getDuelSpinnerDisplayHouses(game)
      : wheelHouses;
  const colorsInPlay = countColorsWithPlayers(wheelHouses);
  const seatsPerColor = inferLobbySeatsPerColor(game, wheelHouses);
  const multiSeatColorLobby = usesMultiSeatColorLobby(game, wheelHouses);
  const sharedStyleLobby =
    multiSeatColorLobby || (!duelGame && getPlanPrizeModel(game) !== "standard");
  const lobbyColorProgressSnippet =
    sharedStyleLobby && isLobbyOpenStatus(game.status)
      ? formatLobbyColorProgressSnippet(wheelHouses)
      : "";
  const roundWinner = latestRound?.house ?? null;
  const winningHouse = roundWinner
    ? wheelHouses.find(
        (house) =>
          Number(house.id) === Number(roundWinner.id) ||
          Number(house.house_number) === Number(roundWinner.house_number),
      ) ?? roundWinner
    : null;

  const viewerCanJoin = canJoinGame(joinGameSnapshot) && !isAdmin();

  const showDuelCountdown =
    duelGame &&
    (isLobbyOpenStatus(game.status) || game.status === "starting") &&
    countdownSeconds > 0 &&
    !isSpinning;

  const showJoinCountdown =
    !duelGame && isLobbyOpenStatus(game.status) && countdownSeconds > 0 && !isSpinning;

  const showPreStartCountdown =
    !duelGame && game.status === "starting" && countdownSeconds > 0 && !isSpinning;

  const isCancelled = game.status === "cancelled";

  const roundForCurrentStage = (game.rounds ?? []).find(
    (round) => Number(round.stage) === Number(game.current_stage ?? 1),
  );
  const awaitingStageRound =
    game.status === "running" && !roundForCurrentStage;

  const lobbyFull = isGameFull(game);

  const showWheelLobbyMarkers =
    !isSpinning &&
    !resultsRevealed &&
    (isLobbyOpenStatus(game.status) ||
      (game.status === "starting" && countdownSeconds > 0));

  const wheelLobbySlots = duelGame ? spinnerHouses : getWheelHousesForStage(game, 1);
  const wheelFullHouseNumbers = showWheelLobbyMarkers
    ? wheelLobbySlots
        .filter((slot) => !isHouseSlotJoinable(slot))
        .map((slot) => Number(slot.house_number))
    : [];

  const playerResult = getPersonalResultMessage(game, myPlayer, {
    winningHouse,
    resultsRevealed,
  });

  const megaDraw = isMegaLotteryGame(game);
  const roomLotteryDraw = isRoomLotteryGame(game);
  const publicDrawHeadline = getPublicDrawHeadline(game, latestRound);
  const showDrawColorHero =
    winningHouse &&
    resultsRevealed &&
    !isSpinning &&
    !isLobbyOpenStatus(game.status) &&
    game.status !== "starting" &&
    (!megaDraw || !isLargeMegaDraw(game));

  const celebrationIntensity = (() => {
    if (
      isCancelled ||
      isSpinning ||
      !resultsRevealed ||
      !winningHouse ||
      !liveDrawWatched ||
      game.status === "lobby_open" ||
      game.status === "countdown" ||
      game.status === "starting"
    ) {
      return null;
    }

    if (
      myPlayer?.id &&
      latestRoundId &&
      isGameRoundBannerAcknowledged(game.id, latestRoundId, myPlayer.id)
    ) {
      return null;
    }

    return personalWinCelebrationIntensity(game, myPlayer, {
      isAdminUser: isAdmin(),
      winningHouse,
    });
  })();

  const celebrationKey =
    celebrationIntensity && latestRoundId
      ? `${latestRoundId}-${celebrationIntensity}`
      : null;

  const toggleAmbience = () => {
    const next = !ambienceOn;
    setAmbienceOn(next);
    setBackgroundAmbienceEnabled(next);
  };

  const confirmDelete = async () => {
    setDeleteLoading(true);
    setDeleteError("");

    try {
      await api.delete(`/games/${id}`);
      setShowDelete(false);
      navigate("/game-lobby");
    } catch (err) {
      setDeleteError(
        err.response?.data?.message || "Failed to delete game.",
      );
    } finally {
      setDeleteLoading(false);
    }
  };

  const confirmCancel = async () => {
    setCancelLoading(true);
    setCancelError("");

    try {
      await api.post(`/games/${id}/cancel`, {
        reason: cancelReason.trim() || undefined,
      });
      setShowCancel(false);
      setCancelReason("");
      await fetchGame({ silent: true, nudge: true });
    } catch (err) {
      setCancelError(
        err.response?.data?.message || "Failed to cancel game.",
      );
    } finally {
      setCancelLoading(false);
    }
  };

  const canCancel =
    isLobbyOpenStatus(game.status) ||
    game.status === "waiting" ||
    game.status === "starting";

  const canDelete =
    game.status === "completed" ||
    game.status === "cancelled" ||
    Number(game.players_joined ?? 0) === 0;

  const duelSlotFor = (houseNumber) =>
    spinnerHouses.find((h) => Number(h.house_number) === Number(houseNumber)) ??
    wheelHouses.find((h) => Number(h.house_number) === Number(houseNumber));

  const duelLabel = (houseNumber, style = "full") =>
    formatHouseLabel(houseNumber, style, {
      duel: duelGame,
      house: duelSlotFor(houseNumber),
    });

  const showFlauntColor = shouldShowFlauntColor(game, myPlayerSeats, {
    isSpinning,
    resultsRevealed,
  });
  const showShareWin = shouldShowShareWin(game, myPlayer, {
    resultsRevealed,
    winningHouse,
  });
  const shareWinAmount = resolveShareWinAmount(game, myPlayer);

  return (
    <div>
      <WinnerCelebration
        active={Boolean(celebrationIntensity)}
        intensity={celebrationIntensity}
        accentColor={winningHouse?.color}
        houseName={
          winningHouse
            ? duelLabel(winningHouse.house_number, "name")
            : undefined
        }
        stageNumber={latestRound?.stage}
        triggerKey={celebrationKey}
        onCelebrationStart={handlePersonalCelebrationShown}
      />

      <ConfirmModal
        open={showDelete}
        variant="reject"
        title="Delete game"
        message={
          canDelete
            ? `"${game.title}" will be permanently removed. This cannot be undone.`
            : `"${game.title}" still has ${Number(
                game.players_joined ?? 0,
              ).toLocaleString()} joined player(s). Cancel the game first to refund them, then delete.`
        }
        confirmLabel={
          canDelete
            ? deleteLoading
              ? "Deleting..."
              : "Delete game"
            : "Got it"
        }
        cancelLabel="Keep game"
        loading={deleteLoading}
        onConfirm={
          canDelete ? confirmDelete : () => setShowDelete(false)
        }
        onCancel={() => {
          if (deleteLoading) return;
          setShowDelete(false);
        }}
      >
        {!canDelete && (
          <p className="text-sm text-red-600">
            Deletion is blocked while players have unsettled stakes.
          </p>
        )}
        {deleteError && (
          <p className="mt-2 text-sm text-red-600">{deleteError}</p>
        )}
      </ConfirmModal>

      <ConfirmModal
        open={showCancel}
        variant="reject"
        title="Cancel game"
        message={`"${game.title}" will be cancelled and all ${Number(
          game.players_joined ?? 0,
        ).toLocaleString()} joined player(s) refunded. This cannot be undone.`}
        confirmLabel={cancelLoading ? "Cancelling..." : "Cancel game"}
        cancelLabel="Keep game"
        loading={cancelLoading}
        onConfirm={confirmCancel}
        onCancel={() => {
          if (cancelLoading) return;
          setShowCancel(false);
        }}
      >
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Reason (optional)
        </label>
        <textarea
          value={cancelReason}
          onChange={(e) => setCancelReason(e.target.value)}
          rows={3}
          maxLength={255}
          placeholder="Shown to players in their refund notification."
          className="w-full rounded-xl border border-gray-200 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-red-200"
        />
        {cancelError && (
          <p className="mt-2 text-sm text-red-600">{cancelError}</p>
        )}
      </ConfirmModal>

      <div className="flex items-center justify-between gap-4">
        <Link
          to={duelGame ? "/two-man-spin" : "/game-lobby"}
          className="text-indigo-600 text-sm hover:underline"
        >
          ← {duelGame ? "Back to 2-Players Game" : "Back to lobby"}
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleAmbience}
            title={ambienceOn ? "Turn off background music" : "Turn on background music"}
            className={`p-2 rounded-lg border text-sm flex items-center gap-1 ${
              ambienceOn
                ? "bg-indigo-50 border-indigo-200 text-indigo-700 dark:bg-indigo-950 dark:border-indigo-400/50 dark:text-indigo-100 dark:hover:bg-indigo-800 dark:hover:text-white"
                : "bg-white border-gray-200 text-gray-500 hover:bg-gray-50"
            }`}
          >
            <Music className="w-4 h-4" />
            <span className="hidden sm:inline">Music</span>
          </button>
          {isAdmin() && canCancel && (
            <button
              type="button"
              onClick={() => {
                setCancelError("");
                setCancelReason("");
                setShowCancel(true);
              }}
              title="Cancel this game and refund players"
              className="p-2 rounded-lg border border-red-300 bg-white text-red-700 hover:bg-red-50 flex items-center gap-1 cursor-pointer"
            >
              <Ban className="w-4 h-4" />
              <span className="hidden sm:inline">Cancel game</span>
            </button>
          )}
          {isAdmin() && !canCancel && canDelete && (
            <button
              type="button"
              onClick={() => {
                setDeleteError("");
                setShowDelete(true);
              }}
              title="Delete this game"
              className="p-2 rounded-lg border border-red-200 bg-white text-red-600 hover:bg-red-50 flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span className="hidden sm:inline">Delete</span>
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 mb-6">
        <h1 className="text-2xl sm:text-3xl font-bold">{game.title}</h1>
        <div className="mt-2">
          <PlanPrizeModelBadge gameOrPlan={game} />
        </div>
        <p className="text-gray-500 capitalize mt-1">
          Status: {game.status} · Stage {game.current_stage} of {game.stages}
        </p>
        {shouldShowPrizeModelRulesCallout(game, { duelGame }) && (
          <MegaDrawRulesCallout gameOrPlan={game} className="mt-4" />
        )}
        {duelGame && (isLobbyOpenStatus(game.status) || game.status === "starting") && (
          <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50 dark:bg-indigo-950/30 dark:border-indigo-800 px-4 py-3 text-sm text-indigo-950 dark:text-indigo-100">
            <strong>2-Players Game</strong> — random color duel · {formatNaira(game.entry_fee)} each (
            {formatNaira(Number(game.entry_fee) * 2)} pot). Winner takes 90%.
            {Number(game.players_joined) < 2 && (
              <div className="mt-3 flex flex-wrap gap-4">
                {(duelPickerHouses.length ? duelPickerHouses : spinnerHouses).map((house) => {
                  const mine =
                    myPlayer &&
                    Number(
                      myPlayer.house_choices?.["1"] ?? myPlayer.house_choices?.[1],
                    ) === Number(house.house_number);

                  return (
                    <div
                      key={house.house_number}
                      className={`inline-flex items-center gap-2 rounded-lg px-2 py-1 ${
                        mine ? "bg-white/80 dark:bg-slate-900/60 ring-2 ring-indigo-400" : ""
                      }`}
                    >
                      <span
                        className="inline-block w-4 h-4 rounded-full border border-black/10 shrink-0"
                        style={{ backgroundColor: house.color }}
                        aria-hidden
                      />
                      <span className="font-medium">{house.house_name}</span>
                      {mine && (
                        <span className="text-xs uppercase tracking-wide text-indigo-700 dark:text-indigo-200">
                          You
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            {Number(game.players_joined) < 2 && myPlayer && (
              <span className="block mt-2 font-medium">
                Waiting for an opponent to pick the other color…
              </span>
            )}
            {viewerCanJoin && (
              <div id="join-game-panel">
                <DuelColorJoinPicker
                  game={game}
                  selectedHouse={duelJoinHouse}
                  onSelectHouse={setDuelJoinHouse}
                  onConfirm={submitGameJoin}
                  joining={joinLoading}
                  error={joinError}
                />
              </div>
            )}
          </div>
        )}
        {!duelGame && viewerCanJoin && multiSeatJoinUi && (
          <div
            id="join-game-panel"
            className="mt-4 rounded-xl border border-indigo-200 bg-white dark:bg-slate-900/40 dark:border-indigo-800 px-4 py-4"
          >
            <p className="text-sm font-semibold text-gray-900 dark:text-white mb-2">
              {myPlayerSeats.length > 0 ? "Add another color" : "Join this game"}
            </p>
            <MultiSeatJoinPanel
              game={game}
              multiSeat={multiSeatMeta}
              myPlayers={myPlayerSeats}
              stages={stageCount}
              pathChoices={megaHouseChoices}
              onPathChoicesChange={setMegaHouseChoices}
              onStakeStageOneHouse={stakeStageOneHouse}
              onStakePath={submitGameJoin}
              joining={joinLoading}
              error={joinError}
              pathMode={false}
            />
          </div>
        )}
        {!duelGame && viewerCanJoin && multiSeatPathUi && (joinPanelOpen || myPlayerSeats.length === 0) && (
          <div
            id="join-game-panel"
            className="mt-4 rounded-xl border border-indigo-200 bg-white dark:bg-slate-900/40 dark:border-indigo-800 px-4 py-4"
          >
            <p className="text-sm font-semibold text-gray-900 dark:text-white mb-2">
              {myPlayerSeats.length > 0 ? "Stake on another path" : "Join this game"}
            </p>
            <MultiSeatJoinPanel
              game={game}
              multiSeat={multiSeatMeta}
              myPlayers={myPlayerSeats}
              stages={stageCount}
              pathChoices={megaHouseChoices}
              onPathChoicesChange={setMegaHouseChoices}
              onStakeStageOneHouse={stakeStageOneHouse}
              onStakePath={submitGameJoin}
              joining={joinLoading}
              error={joinError}
              pathMode
            />
          </div>
        )}
        {!duelGame && viewerCanJoin && !multiSeatJoinUi && !multiSeatPathUi && joinPanelOpen && (
          <div
            id="join-game-panel"
            className="mt-4 rounded-xl border border-indigo-200 bg-white dark:bg-slate-900/40 dark:border-indigo-800 px-4 py-4"
          >
            <p className="text-sm font-semibold text-gray-900 dark:text-white mb-1">Join this game</p>
            <p className="text-xs font-medium text-indigo-800 dark:text-indigo-200 bg-indigo-50 dark:bg-indigo-950/50 rounded-lg px-3 py-2 mb-3">
              Stake: {formatNaira(game.entry_fee)} — fixed for this lobby (cannot change)
            </p>
            <ColorPathPicker
              stages={stageCount}
              choices={megaHouseChoices}
              onChange={setMegaHouseChoices}
            />
            {joinError && (
              <p className="mt-3 text-sm text-red-600 dark:text-red-400">{joinError}</p>
            )}
            <button
              type="button"
              disabled={joinLoading}
              onClick={submitGameJoin}
              className="mt-4 inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 text-white px-6 py-3 font-semibold disabled:opacity-50"
            >
              {joinLoading && <LoaderCircle className="animate-spin" size={18} />}
              Confirm & stake {formatNaira(game.entry_fee)}
            </button>
          </div>
        )}
        {!duelGame && viewerCanJoin && !multiSeatJoinUi && !multiSeatPathUi && !joinPanelOpen && (
          <button
            type="button"
            id="join-game-panel"
            onClick={() => setJoinPanelOpen(true)}
            className="mt-4 w-full sm:w-auto rounded-xl bg-indigo-600 text-white px-6 py-3 font-semibold hover:bg-indigo-700"
          >
            Join — {formatNaira(game.entry_fee)}
          </button>
        )}
        {!duelGame && multiSeatPathUi && viewerCanJoin && myPlayerSeats.length > 0 && !joinPanelOpen && (
          <button
            type="button"
            className="mt-4 rounded-xl border border-indigo-300 px-6 py-3 font-semibold text-indigo-800 dark:text-indigo-100"
            onClick={() => setJoinPanelOpen(true)}
          >
            Stake another path — {formatNaira(game.entry_fee)}
          </button>
        )}
      </div>

      {showDuelCountdown && (
        <CountdownDisplay
          seconds={countdownSeconds}
          title={
            game.status === "starting"
              ? "2-Players game starting soon"
              : Number(game.players_joined) < 2
                ? "Waiting for your opponent"
                : "Get ready to spin"
          }
          subtitle={`${Number(game.players_joined ?? 0).toLocaleString()} / ${Number(game.max_players ?? 2).toLocaleString()} players · ${formatCountdownHint(countdownSeconds)} left${
            game.join_deadline_at
              ? ` · Deadline ${formatDeadlineLabel(game.join_deadline_at)}`
              : ""
          }${myPlayer ? " · You're in!" : ""}`}
          className="mb-6"
        />
      )}

      {showJoinCountdown && (
        <CountdownDisplay
          seconds={countdownSeconds}
          title={
            game.scheduled_draw_at
              ? "Scheduled draw — join before deadline"
              : "Lobby open — join before deadline"
          }
          subtitle={`${Number(game.players_joined ?? 0).toLocaleString()} / ${Number(game.max_players ?? 0).toLocaleString()} players joined · ${formatCountdownHint(countdownSeconds)} left${
            game.join_deadline_at
              ? ` · Draw ${formatDeadlineLabel(game.join_deadline_at)}`
              : ""
          }${
            lobbyColorProgressSnippet ? ` · ${lobbyColorProgressSnippet}` : ""
          }${myPlayer ? " · You're in!" : " · Join from the lobby"}`}
          className="mb-6"
        />
      )}

      {showPreStartCountdown && (
        <CountdownDisplay
          seconds={countdownSeconds}
          title="All houses full — game starting soon!"
          subtitle={`${Number(game.players_joined ?? 0).toLocaleString()} players ready · Spin begins in ${formatCountdownHint(countdownSeconds)}`}
          className="mb-6"
        />
      )}

      {lobbyFull && game.status === "lobby_open" && (
        <div className="bg-green-50 border border-green-200 text-green-900 p-4 rounded-xl mb-6">
          <p className="font-semibold">Lobby full</p>
          <p className="text-sm mt-1">Preparing to start — get ready for the spin.</p>
        </div>
      )}

      {isCancelled && (
        <div className="bg-red-50 border border-red-200 text-red-900 p-4 rounded-xl mb-6">
          <p className="font-semibold">Game cancelled</p>
          <p className="text-sm mt-1">
            {game.cancellation_reason ||
              "This game was cancelled. Stakes have been refunded."}
          </p>
        </div>
      )}

      {playerResult && (
        <div className={`p-4 sm:p-5 rounded-xl mb-6 ${playerResult.className}`}>
          <p className="font-medium">{playerResult.text}</p>
          {game.status === "completed" &&
            myPlayer &&
            (myPlayer.result === "winner" || myPlayer.result === "runner_up") && (
              <Link
                to={duelGame ? "/two-man-spin" : "/game-lobby"}
                className="celebration-cta-light mt-4 block w-full sm:w-auto sm:inline-block text-center py-3 px-6 rounded-xl text-sm font-semibold shadow-sm transition"
              >
                {duelGame ? "Play again — 2-Players Game" : "Play again"}
              </Link>
            )}
          {duelGame &&
            game.status === "completed" &&
            myPlayer?.result === "eliminated" && (
              <Link
                to="/two-man-spin"
                className="mt-4 block w-full sm:inline-block text-center py-3 px-6 rounded-xl bg-indigo-600 text-white font-semibold hover:bg-indigo-700 transition dark:bg-indigo-500 dark:text-white dark:hover:bg-indigo-400"
              >
                Find next game — 2-Players Game
              </Link>
            )}
        </div>
      )}

      <div className="bg-white rounded-2xl shadow p-4 sm:p-8 mb-6 flex flex-col items-center w-full">
        {isCancelled ? (
          <p className="text-gray-600 text-center py-12">
            No spin was run for this game.
          </p>
        ) : (
          <>
        <div
          ref={wheelContainerRef}
          className="relative flex items-center justify-center w-full max-w-[256px] aspect-square mx-auto"
        >
          <div
            className="absolute left-1/2 -translate-x-1/2 top-[2px] z-20 pointer-events-none drop-shadow-[0_3px_6px_rgba(0,0,0,0.35)]"
            aria-hidden
          >
            <svg
              width={Math.round(wheelSize * 0.12)}
              height={Math.round(wheelSize * 0.14)}
              viewBox="0 0 30 36"
              fill="none"
            >
              <path
                d="M15 34 L3 11 C3 7 8 4 15 4 C22 4 27 7 27 11 Z"
                fill="#0f172a"
                stroke="#fbbf24"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <SpinnerWheel
            key={`wheel-${game.id}`}
            houses={spinnerHouses}
            spinSeed={game.id}
            spinning={isSpinning}
            winningHouseNumber={
              resultsRevealed || (isSpinning && winningHouse && wheelWinnerAllowed)
                ? winningHouse?.house_number ?? null
                : null
            }
            landingDurationMs={spinLandingMs}
            totalSpinMs={spinTotalMs}
            spinTimelineStartMs={spinTimelineStartMs}
            spinTimelineEndMs={spinTimelineEndMs}
            size={wheelSize}
            duel={duelGame}
            lobbyMarkers={showWheelLobbyMarkers}
            selectedHouseNumbers={showWheelLobbyMarkers ? myStageOneColors : []}
            fullHouseNumbers={wheelFullHouseNumbers}
            onSpinSettled={handleWheelSpinSettled}
          />
        </div>

        {showWheelLobbyMarkers && myStageOneColors.length > 0 && (
          <p className="text-xs text-gray-500 dark:text-slate-400 mt-2 text-center">
            {sharedStyleLobby ? (
              <>
                ✓ = your color · ✕ = color full
                {seatsPerColor > 1
                  ? ` (up to ${seatsPerColor} players on that color)`
                  : ""}
              </>
            ) : (
              <>✓ = your color · ✕ = full (colors stay true on the wheel)</>
            )}
          </p>
        )}

        <p className="text-xs text-gray-500 dark:text-slate-400 mt-3 text-center">
          {sharedStyleLobby
            ? formatWheelLobbyColorLine(wheelHouses, { seatsPerColor })
            : `${colorsInPlay} of ${wheelHouses.length} house${
                wheelHouses.length === 1 ? "" : "s"
              } in play`}
        </p>

        {showLaunchingSpinUi && (
          <p className="mt-6 text-indigo-600 dark:text-indigo-300 font-medium flex items-center justify-center gap-2">
            <LoaderCircle className="w-4 h-4 animate-spin shrink-0" aria-hidden />
            Launching spin…
          </p>
        )}

        {isSpinning && (
          <p className="mt-6 text-blue-600 font-medium animate-pulse">Spinning...</p>
        )}

        {(megaDraw || roomLotteryDraw) &&
          resultsRevealed &&
          !isSpinning &&
          game.status === "completed" &&
          publicDrawHeadline.title && (
            <div className="mt-4 text-center px-2">
              <p className="text-sm text-gray-500">{publicDrawHeadline.kicker}</p>
              <p className="text-xl font-bold text-gray-900 dark:text-slate-50 mt-1">
                {publicDrawHeadline.title}
              </p>
              <p className="text-sm text-gray-600 dark:text-slate-300 mt-1">
                {publicDrawHeadline.subtitle}
              </p>
            </div>
          )}

        {showDrawColorHero && (
          <div className="mt-4 text-center">
            <p className="text-sm text-gray-500">
              {megaDraw
                ? `Draw color · stage ${latestRound.stage}`
                : `Stage ${latestRound.stage} winner`}
            </p>
            <div className="flex items-center justify-center gap-2 mt-2">
              <span
                className="w-8 h-8 rounded-full border-2 border-white shadow"
                style={{
                  backgroundColor:
                    winningHouse.color ??
                    getHouseColorByNumber(winningHouse.house_number, {
                      duel: true,
                      house: winningHouse,
                    }).color,
                }}
              />
              <span className="text-2xl font-bold">
                {duelLabel(winningHouse.house_number)}
              </span>
            </div>
            {megaDraw && (
              <p className="text-xs text-gray-500 dark:text-slate-400 mt-2 max-w-sm mx-auto">
                Reference color for this draw — personal prizes are chosen at random.
              </p>
            )}
            {roomLotteryDraw && !megaDraw && (
              <p className="text-xs text-gray-500 dark:text-slate-400 mt-2 max-w-sm mx-auto">
                Winning color — up to {Number(game.winner_count).toLocaleString()} seats on
                this color are picked at random for the prize pool.
              </p>
            )}
          </div>
        )}

        {megaDraw &&
          isLargeMegaDraw(game) &&
          winningHouse &&
          resultsRevealed &&
          !isSpinning &&
          game.status === "completed" && (
            <p className="text-xs text-center text-gray-500 dark:text-slate-400 mt-3">
              Draw color: {duelLabel(winningHouse.house_number)} (for transparency)
            </p>
        )}

        {game.status === "completed" && resultsRevealed && !isSpinning && !winningHouse && (
          <p className="mt-6 text-gray-500">Game completed.</p>
        )}
          </>
        )}
      </div>

      <GameChatPanel
        gameId={game.id}
        gameStatus={game.status}
        enabled={Boolean(myPlayer)}
        currentUserId={myPlayer?.user_id}
      />

      <div className="grid md:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl shadow p-6">
          <h2 className="font-bold mb-4">Prizes</h2>
          <ul className="space-y-2 text-sm text-gray-600 dark:text-slate-300">
            <li>Entry stake: {formatNaira(game.entry_fee)}</li>
            {megaDraw ? (
              <>
                <li>
                  {Number(game.winner_count).toLocaleString()} winners — random from the draw
                  color
                </li>
                <li>
                  {Number(game.runner_up_count).toLocaleString()} runner-ups — random from other
                  colors
                </li>
                <li className="text-gray-500 dark:text-slate-400 pt-1">
                  One spin sets the draw color; your personal result is separate from the color
                  shown on the wheel.
                </li>
              </>
            ) : roomLotteryDraw ? (
              <>
                <li>
                  {Number(game.winner_count).toLocaleString()} winners — random from the winning
                  color
                </li>
                <li className="text-gray-500 dark:text-slate-400 pt-1">
                  {getRoomLotteryRulesLine(game)}
                </li>
              </>
            ) : (
              <>
                <li>
                  {isQuickSharedWinGame(game)
                    ? `Up to ${Number(game.winner_count).toLocaleString()} on the winning color — all share the pool`
                    : `Stage winners: ${Number(game.winner_count).toLocaleString()} per spin`}
                </li>
                {Number(game.runner_up_count) > 0 && (
                  <li>
                    Runner-up prizes: up to {Number(game.runner_up_count).toLocaleString()}{" "}
                    when the plan includes them
                  </li>
                )}
                <li className="text-gray-500 dark:text-slate-400 pt-1">
                  {isQuickSharedWinGame(game)
                    ? getQuickSharedWinRulesLine()
                    : "Winnings are credited to wallets after each stage. Prize amounts depend on how many players joined this lobby."}
                </li>
              </>
            )}
          </ul>
        </div>

        <div className="bg-white rounded-2xl shadow p-6">
          <h2 className="font-bold mb-4">Round history</h2>
          {game.rounds?.length === 0 ? (
            <p className="text-gray-500 text-sm">No spins yet.</p>
          ) : (
            <ul className="space-y-2">
              {game.rounds.map((round) => (
                <li
                  key={round.id}
                  className="flex items-center gap-2 text-sm border-b pb-2"
                >
                  <span
                    className="w-4 h-4 rounded-full shrink-0"
                    style={{
                      backgroundColor: resultsRevealed
                        ? getHouseColorByNumber(round.house?.house_number, {
                            duel: duelGame,
                            house: round.house,
                          }).color
                        : "#d1d5db",
                    }}
                  />
                  {megaDraw ? "Draw color" : `Stage ${round.stage}`}:{" "}
                  {resultsRevealed
                    ? duelLabel(round.house?.house_number)
                    : "Spinning…"}
                  {!megaDraw && (
                    <>
                      {" "}
                  · {resultsRevealed ? round.players_after : "—"} survived
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {showFlauntColor && (
        <GameFlauntShare
          game={game}
          myPlayer={myPlayer}
          myPlayers={myPlayerSeats}
          isSpinning={isSpinning}
          resultsRevealed={resultsRevealed}
          duelHouseResolver={duelGame ? duelSlotFor : undefined}
        />
      )}

      {showShareWin && (
          <div className="mt-6 rounded-2xl bg-gradient-to-br from-emerald-700 to-green-800 text-white shadow-lg overflow-hidden p-6">
            <h2 className="text-lg font-bold">Share your win</h2>
            <p className="text-emerald-100 text-sm mt-1">
              You won {formatNaira(shareWinAmount)} in this game — tell friends on WhatsApp.
            </p>
            <div className="mt-4">
              <WinShareActions
                celebration={{
                  id: myPlayer.id,
                  game_id: game.id,
                  game_title: game.title,
                  result:
                    myPlayer.result === "winner" || myPlayer.result === "runner_up"
                      ? myPlayer.result
                      : "winner",
                  amount: shareWinAmount,
                  house_choices: myPlayer.house_choices,
                  is_duel: duelGame,
                  draw_winning_house_number:
                    winningHouse?.house_number ?? latestRound?.house?.house_number ?? null,
                  duel_colors: duelGame
                    ? (duelPickerHouses.length ? duelPickerHouses : spinnerHouses).map((h) => ({
                        house_number: h.house_number,
                        name: h.house_name ?? h.name,
                        color: h.color,
                      }))
                    : null,
                  winning_duel_color:
                    duelGame && winningHouse
                      ? {
                          house_number: winningHouse.house_number,
                          name: winningHouse.house_name ?? winningHouse.name,
                          color: winningHouse.color,
                        }
                      : null,
                }}
              />
            </div>
            <Link
              to={duelGame ? "/two-man-spin" : "/game-lobby"}
              className="celebration-cta-light mt-5 block w-full py-3 rounded-xl text-sm font-semibold text-center transition"
            >
              {duelGame ? "Play again — 2-Players Game" : "Play again"}
            </Link>
          </div>
        )}

      {myPlayerSeats.length > 0 && (
        <div className="mt-6 bg-white dark:bg-slate-900 rounded-2xl shadow p-6">
          <h2 className="font-bold mb-3">
            {myPlayerSeats.length > 1 && !duelGame ? "Your colors" : "Your color path"}
          </h2>
          {myStageOneColors.length > 0 && !duelGame && (
            <div className="flex flex-wrap gap-2 mb-4">
              {myStageOneColors.map((num) => {
                const house = getHouseColorByNumber(num, { duel: false, house: duelSlotFor(num) });

                return (
                  <span
                    key={num}
                    className="inline-flex items-center gap-2 rounded-full bg-emerald-50 dark:bg-emerald-950/40 ring-2 ring-emerald-500/80 px-3 py-1.5 text-sm font-medium text-emerald-900 dark:text-emerald-100"
                  >
                    <span
                      className="w-5 h-5 rounded-full border border-white shadow shrink-0"
                      style={{ backgroundColor: house.color }}
                      aria-hidden
                    />
                    {house.name}
                  </span>
                );
              })}
            </div>
          )}
          <div className="space-y-4">
            {myPlayerSeats.map((seat, seatIdx) => (
              <div key={seat.id ?? seatIdx}>
                {myPlayerSeats.length > 1 && (
                  <p className="text-xs font-semibold text-gray-500 dark:text-slate-400 mb-1">
                    Seat {seatIdx + 1}
                    {stageOneHouseFromPlayer(seat)
                      ? ` · ${formatHouseLabel(stageOneHouseFromPlayer(seat), "name")}`
                      : ""}
                  </p>
                )}
          <div className="flex items-center gap-2 flex-wrap">
                  {Object.entries(seat.house_choices ?? {}).map(([stage, num], idx) => {
                    const house = getHouseColorByNumber(num, {
                      duel: duelGame,
                      house: duelSlotFor(num),
                    });

              return (
                      <span key={`${seat.id ?? seatIdx}-${stage}`} className="flex items-center gap-1">
                  {idx > 0 && <span className="text-gray-400">→</span>}
                  <span className="text-xs text-gray-500">S{stage}</span>
                  <span
                    className="w-6 h-6 rounded-full border border-white shadow"
                    style={{ backgroundColor: house.color }}
                          title={duelLabel(num)}
                  />
                        <span className="text-xs text-gray-600 dark:text-slate-300">{house.name}</span>
                </span>
              );
            })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
