import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { LoaderCircle, Swords } from "lucide-react";
import api from "../api/axios";
import { formatNaira } from "../utils/gameConstants";
import {
  getDuelCreatePlaceholderHouses,
  getDuelPickerDisplayHouses,
  mergeDuelColorsIntoGame,
} from "../utils/duelDisplayColors";
import {
  cacheDuelLobbyColors,
  waitingRowFromCache,
} from "../utils/duelLobbyColorCache";
import { pickPreviewLobbyForStake } from "../utils/duelMatchPreview";
import "./twoManSpin.css";
import { hapticSuccess, hapticTap } from "../utils/haptics";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useDuelPublicConfig } from "../hooks/useDuelPublicConfig";
import { usePageVisible } from "../hooks/usePageVisible";

const DUEL_PAGE_TITLE = "2-Players Game";
const WAITING_POLL_MS = 8_000;

function summariesForStake(summaries, stake) {
  return summaries.filter((row) => Number(row.entry_fee) === Number(stake));
}

function joinableHouseNumbersForStake(summaries, stake) {
  const rows = summariesForStake(summaries, stake);

  if (rows.length === 0) {
    return [1, 2];
  }

  const joinable = [];

  for (let house = 1; house <= 2; house += 1) {
    for (const row of rows) {
      const taken = (row.taken_colors ?? []).map((c) => Number(c.house_number));

      if (!taken.includes(house)) {
        joinable.push(house);
        break;
      }
    }
  }

  return joinable.length > 0 ? joinable : [1, 2];
}

export default function TwoManSpin() {
  useDocumentTitle(DUEL_PAGE_TITLE);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const joinStakeFromUrl = searchParams.get("entry_fee") || searchParams.get("stake");
  const pageVisible = usePageVisible();
  const { config, loading, visible, stakes } = useDuelPublicConfig({ poll: false });

  const [allWaitingSummaries, setAllWaitingSummaries] = useState([]);
  const [waitingHydrated, setWaitingHydrated] = useState(false);
  const [myWaitingGameId, setMyWaitingGameId] = useState(null);
  const [myActiveGameId, setMyActiveGameId] = useState(null);
  const [selectedHouse, setSelectedHouse] = useState(null);
  const [selectedStake, setSelectedStake] = useState(null);
  const [matching, setMatching] = useState(false);
  const [error, setError] = useState("");
  const [waitingNotice, setWaitingNotice] = useState("");
  const pollBackoffUntilRef = useRef(0);

  const lowestStake = stakes.length ? Math.min(...stakes.map(Number)) : 100;
  const activeStake = selectedStake ?? lowestStake;

  const waitingAtActiveStake = useMemo(
    () => summariesForStake(allWaitingSummaries, activeStake),
    [allWaitingSummaries, activeStake],
  );

  const waitingCount = waitingAtActiveStake.length;

  const joinableHouses = useMemo(
    () => joinableHouseNumbersForStake(allWaitingSummaries, activeStake),
    [allWaitingSummaries, activeStake],
  );

  const liveStakeFees = useMemo(() => {
    const fees = new Set(allWaitingSummaries.map((row) => Number(row.entry_fee)));

    return [...fees].sort((a, b) => a - b);
  }, [allWaitingSummaries]);

  const selectedColorSlot =
    selectedHouse == null || selectedHouse === "" ? null : Number(selectedHouse);

  const previewLobby = useMemo(
    () =>
      pickPreviewLobbyForStake(
        allWaitingSummaries,
        activeStake,
        selectedColorSlot,
        myWaitingGameId,
      ),
    [allWaitingSummaries, activeStake, selectedColorSlot, myWaitingGameId],
  );

  const colorLobbySource = useMemo(() => {
    if (previewLobby) {
      return previewLobby;
    }

    if (myWaitingGameId != null) {
      const fromSummaries = allWaitingSummaries.find(
        (row) =>
          Number(row.id) === Number(myWaitingGameId) &&
          row.duel_colors?.length >= 2,
      );

      if (fromSummaries) {
        if (fromSummaries.duel_colors?.length >= 2) {
          return fromSummaries;
        }

        return waitingRowFromCache(myWaitingGameId, activeStake) ?? fromSummaries;
      }

      return waitingRowFromCache(myWaitingGameId, activeStake);
    }

    return null;
  }, [previewLobby, myWaitingGameId, allWaitingSummaries, activeStake]);

  const takenSlotsOnPreview = useMemo(() => {
    if (!colorLobbySource) {
      return new Set();
    }

    return new Set(
      (colorLobbySource.taken_colors ?? []).map((c) => Number(c.house_number)),
    );
  }, [colorLobbySource]);

  const displayColors = useMemo(() => {
    if (colorLobbySource) {
      return getDuelPickerDisplayHouses(colorLobbySource);
    }

    return getDuelCreatePlaceholderHouses();
  }, [colorLobbySource]);

  const showingLiveLobbyColors = Boolean(colorLobbySource);

  const loadWaiting = useCallback(async () => {
    if (!visible) {
      setWaitingHydrated(true);
      return;
    }

    if (Date.now() < pollBackoffUntilRef.current) {
      return;
    }

    try {
      const res = await api.get("/games/duel/waiting");

      setAllWaitingSummaries(
        Array.isArray(res.data?.waiting_summaries) ? res.data.waiting_summaries : [],
      );
      setMyWaitingGameId(res.data?.my_waiting_game_id ?? null);
      setMyActiveGameId(res.data?.my_active_game_id ?? null);
      setError((prev) => (prev.includes("Too many requests") ? "" : prev));
    } catch (err) {
      if (err.response?.status === 429) {
        pollBackoffUntilRef.current = Date.now() + 45_000;
        setError("Too many requests — slowing refresh. You can still pick a stake and play.");
      }
    } finally {
      setWaitingHydrated(true);
    }
  }, [visible]);

  useEffect(() => {
    if (loading) {
      return;
    }

    loadWaiting();
  }, [loading, loadWaiting]);

  useEffect(() => {
    if (loading || !visible || !pageVisible) {
      return;
    }

    loadWaiting();
  }, [pageVisible, loading, visible, loadWaiting]);

  useEffect(() => {
    if (loading || !visible || !pageVisible) {
      return undefined;
    }

    const interval = setInterval(() => {
      if (document.hidden || Date.now() < pollBackoffUntilRef.current) {
        return;
      }

      loadWaiting();
    }, WAITING_POLL_MS);

    return () => clearInterval(interval);
  }, [loading, visible, pageVisible, loadWaiting]);

  /** Only skip the stake page when a duel is already in progress — not while waiting for an opponent. */
  const resumeGameId = myActiveGameId;

  useEffect(() => {
    if (resumeGameId && waitingHydrated) {
      navigate(`/games/${resumeGameId}`, { replace: true });
    }
  }, [resumeGameId, waitingHydrated, navigate]);

  useEffect(() => {
    setSelectedStake((current) => {
      if (current != null && stakes.includes(Number(current))) {
        return current;
      }

      return stakes.length ? Math.min(...stakes.map(Number)) : 100;
    });
  }, [stakes]);

  useEffect(() => {
    if (!joinStakeFromUrl) {
      return;
    }

    const parsed = Number(joinStakeFromUrl);

    if (stakes.includes(parsed)) {
      setSelectedStake(parsed);
    }
  }, [joinStakeFromUrl, stakes]);

  useEffect(() => {
    if (selectedColorSlot == null || waitingCount === 0) {
      return;
    }

    if (!joinableHouses.includes(selectedColorSlot)) {
      setSelectedHouse(null);
    }
  }, [joinableHouses, selectedColorSlot, waitingCount]);

  const startMatch = async () => {
    if (selectedColorSlot == null || matching) {
      return;
    }

    if (waitingCount > 0 && !joinableHouses.includes(selectedColorSlot)) {
      setError("This color is already taken. Choose the other color to join.");
      return;
    }

    setMatching(true);
    setError("");
    hapticTap();

    try {
      const payload = {
        house_number: selectedColorSlot,
        entry_fee: activeStake,
      };

      const res = await api.post("/games/duel/match", payload);

      hapticSuccess();
      const gameId = res.data?.game?.id;
      let duelColors = res.data?.duel_colors;
      const matched = res.data?.matched === true;

      if ((!Array.isArray(duelColors) || duelColors.length < 2) && res.data?.game) {
        const slots = res.data.game.house_slots ?? res.data.game.houseSlots ?? [];

        if (slots.length >= 2) {
          duelColors = slots.map((slot) => ({
            house_number: slot.house_number,
            name: slot.house_name ?? slot.name,
            color: slot.color,
          }));
        }
      }

      if (gameId && Array.isArray(duelColors) && duelColors.length >= 2) {
        cacheDuelLobbyColors(gameId, duelColors);

        const takenHouse = duelColors.find(
          (c) => Number(c.house_number) === Number(selectedColorSlot),
        );

        setAllWaitingSummaries((prev) => {
          const rest = prev.filter((row) => Number(row.id) !== Number(gameId));

          return [
            ...rest,
            {
              id: gameId,
              entry_fee: activeStake,
              duel_colors: duelColors,
              taken_colors: takenHouse ? [takenHouse] : [],
            },
          ];
        });
        setMyWaitingGameId(gameId);
      }

      if (gameId && matched) {
        const seededGame = mergeDuelColorsIntoGame(res.data?.game, duelColors);

        navigate(`/games/${gameId}`, {
          replace: true,
          state: {
            seedGamePayload: {
              game: seededGame,
              my_player: res.data?.my_player ?? null,
            },
          },
        });
        return;
      }

      if (gameId) {
        setWaitingNotice(
          res.data?.message ||
            "Your color pair is locked in — waiting for an opponent with the other side.",
        );
        loadWaiting();
      }
    } catch (err) {
      setError(err.response?.data?.message || "Could not start match.");
    } finally {
      setMatching(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20 text-gray-500 dark:text-slate-400">
        <LoaderCircle className="animate-spin mr-2" size={22} />
        {`Loading ${DUEL_PAGE_TITLE}…`}
      </div>
    );
  }

  if (resumeGameId && waitingHydrated) {
    return (
      <div className="flex justify-center py-20 text-gray-500 dark:text-slate-400">
        <LoaderCircle className="animate-spin mr-2" size={22} />
        Taking you to your game…
      </div>
    );
  }

  if (!visible) {
    return (
      <div className="max-w-lg mx-auto py-16 text-center">
        <p className="text-gray-600 dark:text-slate-300">
          {DUEL_PAGE_TITLE} is not available right now. Check back later or join the main lobby.
        </p>
        <Link to="/game-lobby" className="inline-block mt-4 text-indigo-600 hover:underline">
          Game lobby
        </Link>
      </div>
    );
  }

  const pot = Number(activeStake) * 2;
  const winAmount = pot * 0.9;

  const selectStake = (stake) => {
    hapticTap();
    setSelectedStake(stake);
    setSelectedHouse(null);
    setError("");
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center gap-3 mb-2">
        <Swords className="text-indigo-600" size={28} />
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{DUEL_PAGE_TITLE}</h1>
      </div>
      <p className="text-gray-600 dark:text-slate-300 mb-4">
        Always open — each <strong>new game</strong> gets its own color pair (locked for both players).
        Pick your side, get matched, and spin. Winner takes 90% of the pot.
      </p>

      {config?.always_on && (
        <p className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900 rounded-lg px-3 py-2 mb-6">
          Live matchmaking — colors stay fixed during a game; the next new lobby gets a different
          pair.
        </p>
      )}

      {waitingNotice && (
        <p className="mb-4 text-sm text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl px-4 py-3">
          {waitingNotice}
        </p>
      )}

      {myWaitingGameId && (
        <Link
          to={`/games/${myWaitingGameId}`}
          className="block mb-6 rounded-xl border border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/50 px-4 py-3 text-sm font-semibold text-indigo-800 dark:text-indigo-100 hover:bg-indigo-100 dark:hover:bg-indigo-950"
        >
          Your duel is waiting for an opponent — open your game page →
        </Link>
      )}

      <div className="mb-6">
        <p className="text-sm font-medium text-gray-800 dark:text-slate-200 mb-1">Choose stake</p>
        <p className="text-xs text-gray-500 dark:text-slate-400 mb-2">
          Join a live duel at that amount, or pick any stake to start a new game — you can switch
          anytime.
        </p>
        {!waitingHydrated && (
          <p className="text-xs text-gray-400 dark:text-slate-500 mb-2 animate-pulse">
            Loading live games…
          </p>
        )}
        {liveStakeFees.length > 0 && (
          <p className="text-xs text-indigo-700 dark:text-indigo-300 mb-2">
            Waiting now:{" "}
            {liveStakeFees.map((fee) => formatNaira(fee)).join(", ")}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {stakes.map((stake) => {
            const active = Number(stake) === Number(activeStake);
            const waitingAtStake = summariesForStake(allWaitingSummaries, stake);
            const liveCount = waitingAtStake.length;

            return (
              <button
                key={stake}
                type="button"
                onClick={() => selectStake(stake)}
                className={`rounded-xl px-3 py-2 text-sm font-semibold border-2 transition enabled:hover:border-indigo-400 ${
                  active
                    ? "bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-600/30 ring-2 ring-indigo-300/80 dark:ring-indigo-500/50"
                    : "bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-600 text-gray-900 dark:text-slate-100"
                }`}
              >
                {formatNaira(stake)}
                {liveCount > 0 && (
                  <span
                    className={`ml-1.5 text-[10px] font-bold uppercase inline-flex items-center gap-1 duel-stake-live ${
                      active ? "text-indigo-100" : "text-emerald-600 dark:text-emerald-400"
                    }`}
                  >
                    <span
                      className={`inline-block w-1.5 h-1.5 rounded-full ${
                        active ? "bg-indigo-200" : "bg-emerald-500"
                      }`}
                      aria-hidden
                    />
                    Live{liveCount > 1 ? ` · ${liveCount}` : ""}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {waitingCount > 0 && (
        <p className="text-sm text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900 rounded-xl px-4 py-3 mb-6">
          {waitingCount} player{waitingCount === 1 ? "" : "s"} waiting at {formatNaira(activeStake)}{" "}
          right now.
          {waitingAtActiveStake.map((row) => {
            const taken = row.taken_colors ?? [];

            if (taken.length === 0) {
              return null;
            }

            const label = taken.map((c) => c.name).join(" & ");

            return (
              <span key={row.id} className="flex items-center gap-2 mt-2 text-indigo-800/90 dark:text-indigo-200/90">
                {taken.map((c) => (
                  <span
                    key={`${row.id}-${c.house_number}`}
                    className="inline-block w-3 h-3 rounded-full border border-black/10 shrink-0"
                    style={{ backgroundColor: c.color }}
                    aria-hidden
                  />
                ))}
                Opponent on <strong>{label}</strong> — pick the other color to join.
              </span>
            );
          })}
        </p>
      )}

      <p className="text-sm font-medium text-gray-800 dark:text-slate-200 mb-1">Choose your color</p>
      <p className="text-xs text-gray-500 dark:text-slate-400 mb-3">
        {showingLiveLobbyColors
          ? "These are the colors for this exact game (same on the game page and spinner). Pick the open side to join."
          : waitingCount > 0
            ? "Pick Side 1 or Side 2 to see which live game you will join."
            : "Pick Side 1 or Side 2, then Play — the server assigns one contrasting pair for everyone in that lobby."}
      </p>

      <div className="grid grid-cols-2 gap-4 mb-8 max-w-md">
        {displayColors.map((house) => {
          const slot = house.slot;
          const picked = selectedColorSlot === slot;
          const taken =
            colorLobbySource != null
              ? takenSlotsOnPreview.has(slot)
              : waitingCount > 0 && !joinableHouses.includes(slot);

          return (
            <button
              key={`color-${colorLobbySource?.id ?? "new"}-${slot}-${house.house_number}`}
              type="button"
              disabled={taken}
              aria-pressed={picked}
              data-selected={picked ? "true" : "false"}
              data-taken={taken ? "true" : "false"}
              onClick={() => {
                if (taken) {
                  return;
                }

                hapticTap();
                setSelectedHouse(slot);
                setError("");
              }}
              className="duel-color-btn rounded-2xl px-4 py-6 text-center transition relative"
            >
              {taken && (
                <span className="absolute top-2 right-2 text-[10px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/80 px-2 py-0.5 rounded-full">
                  Taken
                </span>
              )}
              {house.placeholder ? (
                <span className="inline-flex w-12 h-12 rounded-full mb-3 border-2 border-dashed border-slate-400 dark:border-slate-500 items-center justify-center text-sm font-bold text-slate-500 dark:text-slate-400">
                  {slot}
                </span>
              ) : (
                <span
                  className="inline-block w-12 h-12 rounded-full mb-3 border border-black/10"
                  style={{ backgroundColor: house.color }}
                />
              )}
              <span className="block text-lg font-bold text-gray-900 dark:text-white">
                {house.house_name ?? house.name}
              </span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        disabled={selectedColorSlot == null || matching}
        onClick={startMatch}
        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 text-white px-8 py-3.5 font-semibold disabled:opacity-50 cursor-pointer"
      >
        {matching ? (
          <>
            <LoaderCircle className="animate-spin" size={18} />
            Matching…
          </>
        ) : (
          <>Play · {formatNaira(activeStake)}</>
        )}
      </button>

      <p className="text-sm text-gray-500 mt-3">
        Win up to {formatNaira(winAmount)} if your color lands.
      </p>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      <p className="mt-8 text-xs text-gray-500">
        Prefer big draws?{" "}
        <Link to="/game-lobby" className="text-indigo-600 hover:underline">
          Join the main lobby
        </Link>
        .
      </p>
    </div>
  );
}
