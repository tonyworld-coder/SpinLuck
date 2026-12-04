import { useEffect, useState } from "react";
import { prefersReducedMotion } from "../utils/motionPreference";

/**
 * Ease-out count-up for prize amounts in celebration modals.
 */
export function useAnimatedAmount(target, { durationMs = 900 } = {}) {
  const numericTarget = Math.max(0, Number(target) || 0);
  const [display, setDisplay] = useState(() =>
    prefersReducedMotion() ? numericTarget : 0,
  );

  useEffect(() => {
    if (prefersReducedMotion()) {
      setDisplay(numericTarget);
      return;
    }

    if (numericTarget <= 0) {
      setDisplay(0);
      return;
    }

    setDisplay(0);
    const start = performance.now();
    let frameId = 0;

    const tick = (now) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - (1 - progress) ** 3;
      setDisplay(numericTarget * eased);

      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frameId);
    };
  }, [numericTarget, durationMs]);

  return display;
}
