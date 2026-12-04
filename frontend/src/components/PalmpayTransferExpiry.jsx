import { useEffect, useRef, useState } from "react";

function formatMmSs(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

/**
 * Live countdown until a one-time transfer account expires.
 * @param {{ expiresAt: number, onExpired?: () => void }} props — expiresAt = Unix ms
 */
export default function PalmpayTransferExpiry({ expiresAt, onExpired }) {
  const [secondsLeft, setSecondsLeft] = useState(() =>
    Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000)),
  );

  const expiredNotifiedRef = useRef(false);

  useEffect(() => {
    expiredNotifiedRef.current = false;

    const tick = () => {
      const left = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left === 0 && !expiredNotifiedRef.current) {
        expiredNotifiedRef.current = true;
        onExpired?.();
      }
    };

    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [expiresAt, onExpired]);

  const expired = secondsLeft <= 0;
  const urgent = !expired && secondsLeft <= 300;

  return (
    <p
      className={`text-sm mb-3 ${
        expired
          ? "text-red-700 dark:text-red-300 font-semibold"
          : urgent
            ? "text-amber-800 dark:text-amber-200"
            : ""
      }`}
      style={expired || urgent ? undefined : { color: "var(--gh-muted)" }}
      role="timer"
      aria-live="polite"
    >
      {expired ? (
        <>This account has expired. Close and start a new bank transfer to get fresh details.</>
      ) : (
        <>
          This one-time account expires in{" "}
          <span
            className={`font-mono font-bold tabular-nums ${
              urgent ? "text-amber-700 dark:text-amber-300" : "text-emerald-600 dark:text-emerald-400"
            }`}
          >
            {formatMmSs(secondsLeft)}
          </span>
        </>
      )}
    </p>
  );
}

export function palmpayTransferExpiresAt(virtualAccount) {
  const seconds = Number(virtualAccount?.expiresInSeconds) || 1800;
  return Date.now() + seconds * 1000;
}
