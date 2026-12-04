import { useEffect, useRef } from "react";
import { startCountdownBeeps, stopCountdownBeeps } from "../utils/gameSounds";

/**
 * Beeps on wall-clock second boundaries during the urgent countdown window.
 * Not tied to React render ticks or polling intervals.
 */
export function useCountdownBeeps(active, getRemainingSeconds) {
  const getRemainingRef = useRef(getRemainingSeconds);

  getRemainingRef.current = getRemainingSeconds;

  useEffect(() => {
    if (!active) {
      stopCountdownBeeps();
      return;
    }

    startCountdownBeeps(() => getRemainingRef.current());

    return () => stopCountdownBeeps();
  }, [active]);
}
