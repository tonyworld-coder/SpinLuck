import { useEffect, useRef } from "react";
import { isCelebrationSeen } from "../utils/celebrationAckStorage";
import {
  isGameRoundModalAcknowledged,
  markGameRoundModalAcknowledged,
} from "../utils/gameRoundResultAckStorage";
import { requestCelebrationsRefresh } from "../utils/winCelebrationsEvents";
import { dispatchWalletBalanceRefresh } from "../utils/walletBalance";

const TERMINAL_RESULTS = new Set(["winner", "runner_up", "eliminated"]);

/**
 * After a live spin reveals results, surface the login acknowledgement modals once.
 */
export function useLiveDrawAcknowledgement({
  game,
  myPlayer,
  latestRoundId,
  resultsRevealed,
  isSpinning,
  liveDrawWatched,
}) {
  const lastAckKeyRef = useRef(null);

  useEffect(() => {
    lastAckKeyRef.current = null;
  }, [game?.id]);

  useEffect(() => {
    if (!game || !myPlayer) {
      return;
    }

    if (!resultsRevealed || isSpinning) {
      return;
    }

    if (!liveDrawWatched) {
      return;
    }

    if (!TERMINAL_RESULTS.has(myPlayer.result)) {
      return;
    }

    const key = `${myPlayer.id}:${myPlayer.result}`;

    if (game.status !== "completed") {
      dispatchWalletBalanceRefresh();

      const waitTimer = window.setTimeout(() => {
        requestCelebrationsRefresh({ preferGamePlayerId: myPlayer.id });
      }, 600);

      return () => {
        window.clearTimeout(waitTimer);
      };
    }

    if (lastAckKeyRef.current === key) {
      return;
    }

    if (
      latestRoundId &&
      isGameRoundModalAcknowledged(game.id, latestRoundId, myPlayer.id)
    ) {
      lastAckKeyRef.current = key;
      return;
    }

    if (isCelebrationSeen(myPlayer.id)) {
      lastAckKeyRef.current = key;

      if (latestRoundId) {
        markGameRoundModalAcknowledged(game.id, latestRoundId, myPlayer.id);
      }

      return;
    }

    lastAckKeyRef.current = key;

    const queueModal = () => {
      dispatchWalletBalanceRefresh();
      requestCelebrationsRefresh({ preferGamePlayerId: myPlayer.id });
    };

    queueModal();

    const retryTimer = window.setTimeout(queueModal, 900);

    return () => {
      window.clearTimeout(retryTimer);
    };
  }, [
    game?.id,
    game?.status,
    latestRoundId,
    myPlayer?.id,
    myPlayer?.result,
    resultsRevealed,
    isSpinning,
    liveDrawWatched,
  ]);
}
