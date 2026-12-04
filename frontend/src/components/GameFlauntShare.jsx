import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Download, Image as ImageIcon, MessageCircle, Share2 } from "lucide-react";
import { formatHouseLabel, getHouseColorByNumber } from "../utils/gameConstants";
import { resolveHouseFromGame } from "../utils/houseColorResolve";
import { isDuelGame } from "../utils/gameHelpers";
import {
  downloadShareImage,
  getShareGameHeadline,
  getShareGamePlayerLine,
  renderGameShareImage,
  shareGameFlaunt,
} from "../utils/gameShareImage";
import { hapticTap } from "../utils/haptics";
import { shouldShowFlauntColor } from "../utils/gameHelpers";
import { stageOneHouseFromPlayer, stageOneHousesFromPlayers } from "../utils/playerSeats";

function buildShareContext(game, houseNumber, duelHouseResolver) {
  const stageOneHouse = houseNumber
    ? duelHouseResolver
      ? getHouseColorByNumber(houseNumber, {
          duel: true,
          house: duelHouseResolver(houseNumber),
        })
      : resolveHouseFromGame(game, houseNumber)
    : null;
  const colorName = stageOneHouse?.name ?? null;
  const colorHex = stageOneHouse?.color ?? null;

  if (!game || !houseNumber || !colorName || !colorHex) {
    return null;
  }

  const gameTitle = getShareGameHeadline(game);
  const gameSubline = getShareGamePlayerLine(game);

  return {
    houseNumber,
    colorName,
    colorHex,
    gameTitle,
    gameSubline,
    entryFee: Number(game.entry_fee ?? 0),
    playersJoined: Number(game.players_joined ?? 0),
    maxPlayers: Number(game.max_players ?? 0),
  };
}

export default function GameFlauntShare({
  game,
  myPlayer,
  myPlayers = [],
  isSpinning = false,
  resultsRevealed = false,
  duelHouseResolver = null,
}) {
  const duel = isDuelGame(game);
  const seats = myPlayers?.length ? myPlayers : myPlayer ? [myPlayer] : [];
  const seatSlides = useMemo(() => {
    const seen = new Set();

    return seats
      .map((player) => {
        const houseNumber = stageOneHouseFromPlayer(player);

        if (!houseNumber || seen.has(houseNumber)) {
          return null;
        }

        seen.add(houseNumber);

        return { player, houseNumber };
      })
      .filter(Boolean);
  }, [seats]);

  const [slideIndex, setSlideIndex] = useState(0);
  const [previewUrls, setPreviewUrls] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const safeIndex = seatSlides.length
    ? Math.min(slideIndex, seatSlides.length - 1)
    : 0;
  const activeSlide = seatSlides[safeIndex] ?? null;
  const houseNumber = activeSlide?.houseNumber ?? null;

  const shareContext = useMemo(
    () => buildShareContext(game, houseNumber, duel ? duelHouseResolver : null),
    [game, houseNumber, duel, duelHouseResolver],
  );

  useEffect(() => {
    if (safeIndex !== slideIndex) {
      setSlideIndex(safeIndex);
    }
  }, [safeIndex, slideIndex]);

  useEffect(() => {
    if (!game || seatSlides.length === 0) {
      return undefined;
    }

    let cancelled = false;
    const created = [];

    (async () => {
      const next = {};

      for (const slide of seatSlides) {
        const ctx = buildShareContext(
          game,
          slide.houseNumber,
          duel ? duelHouseResolver : null,
        );

        if (!ctx) {
          continue;
        }

        try {
          const blob = await renderGameShareImage({
            colorName: ctx.colorName,
            colorHex: ctx.colorHex,
            gameTitle: ctx.gameTitle,
            gameSubline: ctx.gameSubline,
            entryFee: ctx.entryFee,
            playersJoined: ctx.playersJoined,
            maxPlayers: ctx.maxPlayers,
          });

          if (cancelled) {
            return;
          }

          const url = URL.createObjectURL(blob);
          created.push(url);
          next[slide.houseNumber] = url;
        } catch {
          /* skip preview for this slide */
        }
      }

      if (!cancelled) {
        setPreviewUrls((prev) => {
          Object.values(prev).forEach((u) => URL.revokeObjectURL(u));
          return next;
        });
        setError(Object.keys(next).length ? null : "Could not build preview");
      }
    })();

    return () => {
      cancelled = true;
      created.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [game, seatSlides, duel, duelHouseResolver]);

  const ensureImage = useCallback(async () => {
    if (!shareContext) {
      throw new Error("Missing share details");
    }

    return renderGameShareImage({
      colorName: shareContext.colorName,
      colorHex: shareContext.colorHex,
      gameTitle: shareContext.gameTitle,
      gameSubline: shareContext.gameSubline,
      entryFee: shareContext.entryFee,
      playersJoined: shareContext.playersJoined,
      maxPlayers: shareContext.maxPlayers,
    });
  }, [shareContext]);

  const flauntCheckPlayer = seats[0] ?? myPlayer;

  if (
    !shouldShowFlauntColor(game, seats.length ? seats : myPlayer, {
      isSpinning,
      resultsRevealed,
    }) ||
    !houseNumber ||
    !shareContext
  ) {
    return null;
  }

  const previewUrl = previewUrls[houseNumber] ?? null;
  const multi = seatSlides.length > 1;
  const formatStakeName = (n) => {
    if (duel && duelHouseResolver) {
      return getHouseColorByNumber(n, {
        duel: true,
        house: duelHouseResolver(n),
      }).name;
    }

    return resolveHouseFromGame(game, n)?.name ?? formatHouseLabel(n, "name");
  };

  const allColorLabels = stageOneHousesFromPlayers(seats)
    .map((n) => formatStakeName(n))
    .join(" & ");

  const run = async (action) => {
    hapticTap();
    setBusy(true);
    setError(null);

    try {
      await action();
    } catch {
      setError("Share failed — try again");
    } finally {
      setBusy(false);
    }
  };

  const goSlide = (delta) => {
    setSlideIndex((i) => {
      const next = i + delta;

      if (next < 0) {
        return seatSlides.length - 1;
      }

      if (next >= seatSlides.length) {
        return 0;
      }

      return next;
    });
  };

  return (
    <div className="mt-6 bg-gradient-to-br from-indigo-600 to-violet-700 text-white rounded-2xl shadow-lg overflow-hidden">
      <div className="p-6">
        <div className="flex items-start gap-3">
          <ImageIcon className="shrink-0 mt-0.5" size={24} />
          <div className="flex-1 min-w-0">
            <h2 className="text-lg font-bold">
              {multi ? "Flaunt your colors" : "Flaunt your color"}
            </h2>
            <p className="text-indigo-100 text-sm mt-1">
              {multi ? (
                <>
                  You&apos;re staked on{" "}
                  <span className="font-semibold text-white">{allColorLabels}</span>. Swipe
                  between share cards for each color.
                </>
              ) : (
                <>
                  Share on WhatsApp so friends see you&apos;re in{" "}
                  <span className="font-semibold text-white">{shareContext.colorName}</span>.
                </>
              )}
            </p>

            <div className="mt-4 flex flex-col sm:flex-row gap-4 items-start">
              <div className="w-full sm:w-48 shrink-0">
                {previewUrl && (
                  <img
                    src={previewUrl}
                    alt={`SpinLuck share card — ${shareContext.colorName}`}
                    className="w-full rounded-xl border-2 border-white/25 shadow-md"
                  />
                )}
                {multi && (
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      aria-label="Previous color"
                      onClick={() => goSlide(-1)}
                      className="p-2 rounded-lg bg-white/15 hover:bg-white/25 transition"
                    >
                      <ChevronLeft size={18} />
                    </button>
                    <div className="flex flex-col items-center flex-1 min-w-0">
                      <span className="text-xs text-indigo-200">
                        Color {safeIndex + 1} of {seatSlides.length}
                      </span>
                      <span className="text-sm font-semibold truncate w-full text-center">
                        {shareContext.colorName}
                      </span>
                      <div className="flex gap-1.5 mt-1">
                        {seatSlides.map((s, idx) => (
                          <button
                            key={s.houseNumber}
                            type="button"
                            aria-label={`Show ${formatHouseLabel(s.houseNumber, "name")}`}
                            onClick={() => setSlideIndex(idx)}
                            className={`w-2.5 h-2.5 rounded-full transition ${
                              idx === safeIndex ? "bg-white scale-110" : "bg-white/35"
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label="Next color"
                      onClick={() => goSlide(1)}
                      className="p-2 rounded-lg bg-white/15 hover:bg-white/25 transition"
                    >
                      <ChevronRight size={18} />
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      const blob = await ensureImage();
                      await shareGameFlaunt({ blob });
                    })
                  }
                  className="inline-flex items-center gap-1.5 text-sm font-semibold bg-green-600 hover:bg-green-700 disabled:opacity-60 px-3 py-2 rounded-xl transition"
                >
                  <MessageCircle size={16} />
                  WhatsApp
                </button>

                {typeof navigator !== "undefined" &&
                  typeof navigator.share === "function" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          const blob = await ensureImage();
                          const file = new File([blob], "spinluck-my-color.png", {
                            type: "image/png",
                          });
                          await navigator.share({ files: [file] });
                        })
                      }
                      className="inline-flex items-center gap-1.5 text-sm font-semibold bg-white/15 hover:bg-white/25 disabled:opacity-60 px-3 py-2 rounded-xl transition"
                    >
                      <Share2 size={16} />
                      Share
                    </button>
                  )}

                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      const blob = await ensureImage();
                      downloadShareImage(blob);
                    })
                  }
                  className="inline-flex items-center gap-1.5 text-sm font-semibold bg-white/15 hover:bg-white/25 disabled:opacity-60 px-3 py-2 rounded-xl transition"
                >
                  <Download size={16} />
                  Save image
                </button>
              </div>
            </div>

            {error && <p className="text-amber-200 text-sm mt-3">{error}</p>}

            <p className="text-xs text-indigo-200/90 mt-4">
              Sends the image only — no links in the WhatsApp caption. Card shows{" "}
              {shareContext.colorName}
              {multi ? ` (color ${safeIndex + 1} of ${seatSlides.length})` : ""}
              {flauntCheckPlayer &&
              Object.keys(flauntCheckPlayer.house_choices ?? {}).length > 1
                ? " — stage 1 pick for this seat"
                : ""}
              . On desktop WhatsApp, save the image and attach it in chat if needed.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
