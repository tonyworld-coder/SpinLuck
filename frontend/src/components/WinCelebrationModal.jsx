import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { Trophy } from "lucide-react";
import { formatNaira } from "../utils/gameConstants";
import {
  getCelebrationShareHouseVisual,
  getLoginAcknowledgementCopy,
} from "../utils/drawResultAcknowledgement";
import { isDuelGame } from "../utils/gameHelpers";
import { hapticSuccess } from "../utils/haptics";
import { playRevealChime, unlockGameAudio } from "../utils/gameSounds";
import { useAnimatedAmount } from "../hooks/useAnimatedAmount";
import { dispatchWalletBalanceRefresh } from "../utils/walletBalance";
import { winResultLabel } from "../utils/winShareImage";
import WinShareActions from "./WinShareActions";
import WinnerCelebration from "./WinnerCelebration";

export default function WinCelebrationModal({
  celebration,
  dismissing,
  onDismiss,
  onDismissed,
  onRefreshCelebration,
}) {
  const openedRef = useRef(null);
  const payoutRetryRef = useRef(0);

  const amount = Number(celebration?.amount) || 0;
  const animatedAmount = useAnimatedAmount(amount, { durationMs: 850 });
  const duel = isDuelGame(celebration);
  const house = getCelebrationShareHouseVisual(celebration);

  useEffect(() => {
    if (!celebration?.id) {
      return;
    }

    if (openedRef.current === celebration.id) {
      return;
    }

    openedRef.current = celebration.id;
    hapticSuccess();
    dispatchWalletBalanceRefresh();

    const playWinSound = () =>
      playRevealChime({ key: `win-modal-${celebration.id}`, force: true });

    void unlockGameAudio().then(playWinSound);
    const retry = window.setTimeout(() => {
      void unlockGameAudio().then(playWinSound);
    }, 420);

    return () => window.clearTimeout(retry);
  }, [celebration?.id]);

  useEffect(() => {
    if (amount > 0) {
      dispatchWalletBalanceRefresh();
    }
  }, [amount]);

  useEffect(() => {
    payoutRetryRef.current = 0;
  }, [celebration?.id]);

  useEffect(() => {
    if (!celebration?.id || !onRefreshCelebration) {
      return;
    }

    if (amount > 0) {
      return;
    }

    if (payoutRetryRef.current >= 2) {
      return;
    }

    const delayMs = payoutRetryRef.current === 0 ? 900 : 2200;
    const timer = setTimeout(() => {
      payoutRetryRef.current += 1;
      onRefreshCelebration({ preferGamePlayerId: celebration.id });
    }, delayMs);

    return () => clearTimeout(timer);
  }, [celebration?.id, amount, onRefreshCelebration]);

  if (!celebration) {
    return null;
  }

  const { headline, body: acknowledgementBody } = getLoginAcknowledgementCopy(celebration);
  const accentStyle = house?.color
    ? { boxShadow: `inset 0 4px 0 0 ${house.color}` }
    : undefined;

  const confettiIntensity =
    celebration.result === "runner_up" ? "runner_up" : "winner";

  const nextGamePath = duel ? "/two-man-spin" : "/game-lobby";
  const nextGameLabel = duel ? "Play again — 2-Players Game" : "Play again";

  const goToNextGame = () => {
    if (!dismissing) {
      onDismiss();
    }
  };

  return (
    <>
      <WinnerCelebration
        active
        intensity={confettiIntensity}
        accentColor={house?.color}
        houseName={house?.name}
        triggerKey={`win-modal-${celebration.id}`}
        showBanner={false}
        layerZIndex={105}
      />

    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="win-celebration-title"
    >
      <div
        className="w-full max-w-md rounded-3xl overflow-hidden shadow-2xl bg-gradient-to-br from-emerald-700 via-green-700 to-emerald-900 text-white animate-celebration-pop"
        style={accentStyle}
      >
        <div className="px-6 pt-8 pb-6 text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-yellow-400/20 border border-yellow-300/40 mb-4">
            <Trophy className="text-yellow-300" size={32} />
          </div>

          <h2 id="win-celebration-title" className="text-2xl font-bold tracking-tight">
            {headline}
          </h2>
          <p className="text-emerald-100 mt-2 text-sm leading-relaxed">{acknowledgementBody}</p>
          <p className="text-emerald-200/80 mt-2 text-xs">{winResultLabel(celebration.result)}</p>

          {amount > 0 ? (
            <>
              <p className="text-4xl sm:text-5xl font-extrabold mt-5 tabular-nums">
                {formatNaira(animatedAmount)}
              </p>
              <p className="text-xs text-emerald-200/90 mt-2">Credited to your SpinLuck wallet</p>
            </>
          ) : (
            <p className="text-sm text-emerald-100/90 mt-5 animate-pulse">
              Updating your prize…
            </p>
          )}
        </div>

        <div className="bg-black/20 px-6 py-5 border-t border-white/10">
          <Link
            to={nextGamePath}
            onClick={goToNextGame}
            className="celebration-cta-light block w-full py-3.5 rounded-xl text-sm font-semibold text-center transition shadow-md"
          >
            {nextGameLabel}
          </Link>

          <p className="text-center text-sm text-emerald-50 mt-5 mb-4 font-medium">
            Flaunt your win — share with friends
          </p>
          <WinShareActions celebration={celebration} onShared={onDismissed} />

          <button
            type="button"
            disabled={dismissing}
            onClick={onDismiss}
            className="mt-3 w-full py-3.5 rounded-xl text-sm font-semibold text-center border-2 border-white/35 bg-white/20 text-white shadow-md transition enabled:hover:bg-white enabled:hover:text-emerald-900 enabled:active:scale-[0.99] disabled:opacity-60"
          >
            {dismissing ? "Saving…" : "Not now — I'll share later"}
          </button>
        </div>
      </div>
    </div>
    </>
  );
}
