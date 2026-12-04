import { useCallback, useEffect, useRef, useState } from "react";
import api from "../api/axios";
import { isAdmin } from "../utils/gameConstants";
import {
  filterUnseenCelebrations,
  isCelebrationSeen,
  markCelebrationSeen,
} from "../utils/celebrationAckStorage";
import {
  isGameRoundModalAcknowledged,
  markGameRoundModalAcknowledged,
} from "../utils/gameRoundResultAckStorage";
import { subscribeCelebrationsRefresh } from "../utils/winCelebrationsEvents";
import { playRevealChime } from "../utils/gameSounds";
import DrawResultConsolationModal from "./DrawResultConsolationModal";
import WinCelebrationModal from "./WinCelebrationModal";

function celebrationRoundId(row) {
  return row?.round_id ?? row?.game_round_id ?? row?.latest_round_id ?? null;
}

function isCelebrationAcknowledged(row) {
  if (!row?.id) {
    return true;
  }

  if (isCelebrationSeen(row.id)) {
    return true;
  }

  const roundId = celebrationRoundId(row);

  if (row.game_id && roundId) {
    return isGameRoundModalAcknowledged(row.game_id, roundId, row.id);
  }

  return false;
}

function filterAcknowledgedCelebrations(rows) {
  return filterUnseenCelebrations(rows).filter((row) => !isCelebrationAcknowledged(row));
}

function pickActiveCelebration(current, pending, options = {}) {
  const queue = filterAcknowledgedCelebrations(pending);

  if (current) {
    const fresh = queue.find((row) => Number(row.id) === Number(current.id));

    return fresh ?? current;
  }

  const preferPlayerId = options.preferGamePlayerId;

  if (preferPlayerId != null) {
    const match = queue.find((row) => Number(row.id) === Number(preferPlayerId));

    if (match) {
      return match;
    }
  }

  const preferGameId = options.preferGameId;

  if (preferGameId != null) {
    const match = queue.find((row) => Number(row.game_id) === Number(preferGameId));

    if (match) {
      return match;
    }
  }

  return queue[0] ?? null;
}

export default function WinCelebrationsHost() {
  const [pending, setPending] = useState([]);
  const [active, setActive] = useState(null);
  const [dismissing, setDismissing] = useState(false);
  const markedDisplayedRef = useRef(null);

  const load = useCallback(async (options = {}) => {
    if (isAdmin()) {
      return;
    }

    try {
      const res = await api.get("/wins/celebrations");
      const rawPending = Array.isArray(res.data?.pending) ? res.data.pending : [];
      const nextPending = filterAcknowledgedCelebrations(rawPending);
      setPending(nextPending);
      setActive((current) => {
        const picked = pickActiveCelebration(current, nextPending, options);

        if (
          current &&
          picked &&
          Number(picked.id) === Number(current.id)
        ) {
          const fresh = nextPending.find((row) => Number(row.id) === Number(current.id));

          return fresh ?? picked;
        }

        return picked;
      });
    } catch {
      // non-blocking
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    return subscribeCelebrationsRefresh((options) => {
      load(options);
    });
  }, [load]);

  useEffect(() => {
    if (!active?.id || markedDisplayedRef.current === active.id) {
      return;
    }

    markedDisplayedRef.current = active.id;
    markCelebrationSeen(active.id);

    if (active.result === "winner" || active.result === "runner_up") {
      void playRevealChime({ key: `celebration-modal-${active.id}`, force: true });
    }
  }, [active?.id, active?.result]);

  useEffect(() => {
    if (isAdmin()) {
      return;
    }

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        load();
      }
    };

    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [load]);

  const dismissActive = async () => {
    if (!active?.id) {
      return;
    }

    const dismissed = active;
    markCelebrationSeen(dismissed.id);

    const roundId = celebrationRoundId(dismissed);

    if (dismissed.game_id && roundId) {
      markGameRoundModalAcknowledged(dismissed.game_id, roundId, dismissed.id);
    }

    setDismissing(true);
    setActive(null);

    try {
      await api.post(`/wins/celebrations/${dismissed.id}/dismiss`);
      setPending((rows) => rows.filter((row) => row.id !== dismissed.id));
    } catch {
      setPending((rows) => rows.filter((row) => row.id !== dismissed.id));
    } finally {
      setDismissing(false);
    }
  };

  const handleShared = async () => {
    await dismissActive();
  };

  if (!active) {
    return null;
  }

  if (active.result === "eliminated") {
    return (
      <DrawResultConsolationModal
        celebration={active}
        dismissing={dismissing}
        onDismiss={dismissActive}
      />
    );
  }

  return (
    <WinCelebrationModal
      celebration={active}
      dismissing={dismissing}
      onDismiss={dismissActive}
      onDismissed={handleShared}
      onRefreshCelebration={load}
    />
  );
}
