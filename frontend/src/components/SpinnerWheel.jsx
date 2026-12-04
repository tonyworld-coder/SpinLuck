import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { getHouseColorByNumber, HOUSE_COLORS } from "../utils/gameConstants";
import { syncSpinTicks, resetSpinTickTracking } from "../utils/gameSounds";
import {
  cruiseSpinRampMs,
  cruiseSpinSpeedDegPerMs,
  spinSeededUnit,
  smoothstep01,
  wheelFortuneDecelEase,
} from "../utils/spinWheelTimeline";

function resolveHouseVisual(house, duel = false) {
  const houseNumber = Number(house?.house_number) || 1;

  return getHouseColorByNumber(houseNumber, { duel, house: duel ? house : null });
}

function labelTextColor(hex) {
  const value = hex.replace("#", "");
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

  return luminance > 0.55 ? "#111827" : "#ffffff";
}

function slicePath(cx, cy, radius, startAngle, endAngle) {
  const x1 = cx + radius * Math.cos(startAngle);
  const y1 = cy + radius * Math.sin(startAngle);
  const x2 = cx + radius * Math.cos(endAngle);
  const y2 = cy + radius * Math.sin(endAngle);
  const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;

  return `M ${cx} ${cy} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} Z`;
}

export function computeWheelRotation(houseCount, winnerIndex, fullSpins = 7) {
  if (houseCount <= 0 || winnerIndex < 0) {
    return 0;
  }

  const sliceDeg = 360 / houseCount;

  return 360 * fullSpins - (winnerIndex + 0.5) * sliceDeg;
}

function computeLandingRotation(currentRotation, houseCount, targetIndex, extraTurns = 3) {
  if (targetIndex < 0 || houseCount <= 0) {
    return currentRotation;
  }

  const sliceTarget = computeWheelRotation(houseCount, targetIndex, 0);
  const minRotation = currentRotation + 360 * (2 + extraTurns);
  let target = sliceTarget;

  while (target < minRotation) {
    target += 360;
  }

  return target;
}

function spinStartRotation(spinSeed) {
  if (spinSeed == null || spinSeed === "") {
    return Math.random() * 360;
  }

  const n = Number(spinSeed);

  if (!Number.isFinite(n)) {
    return Math.random() * 360;
  }

  return ((n * 137.508) % 360 + 360) % 360;
}

function resolveWinnerIndex(displayHouses, winningHouseNumber) {
  if (winningHouseNumber == null) {
    return -1;
  }

  return displayHouses.findIndex(
    (house) => Number(house.house_number) === Number(winningHouseNumber),
  );
}

function sliceMarkerRadius(size, sliceRadius) {
  return sliceRadius * 0.58;
}

export default function SpinnerWheel({
  houses = [],
  spinning = false,
  winningHouseNumber = null,
  landingDurationMs = 5200,
  totalSpinMs = 12_000,
  spinTimelineStartMs = null,
  spinTimelineEndMs = null,
  size = 256,
  spinSeed = null,
  duel = false,
  lobbyMarkers = false,
  selectedHouseNumbers = [],
  fullHouseNumbers = [],
  onSpinSettled = null,
}) {
  const selectedSet = useMemo(
    () => new Set(selectedHouseNumbers.map((n) => Number(n)).filter(Boolean)),
    [selectedHouseNumbers],
  );
  const fullSet = useMemo(
    () => new Set(fullHouseNumbers.map((n) => Number(n)).filter(Boolean)),
    [fullHouseNumbers],
  );
  const displayHouses = useMemo(() => {
    if (duel) {
      return houses.length > 0
        ? houses
        : HOUSE_COLORS.map((house) => ({
            house_number: house.number,
            house_name: house.name,
            color: house.color,
          }));
    }

    const count =
      houses.length > 0
        ? Math.min(
            HOUSE_COLORS.length,
            Math.max(...houses.map((h) => Number(h.house_number) || 0)),
          )
        : HOUSE_COLORS.length;

    const byNumber = new Map(houses.map((h) => [Number(h.house_number), h]));

    return HOUSE_COLORS.slice(0, count).map((canonical) => {
      const row = byNumber.get(canonical.number);

      return {
        ...(row || {}),
        stage: Number(row?.stage ?? 1),
        house_number: canonical.number,
        house_name: canonical.name,
        color: canonical.color,
        abbrev: canonical.abbrev,
        current_players: row?.current_players ?? 0,
        max_players: row?.max_players ?? 1,
        status: row?.status ?? "open",
      };
    });
  }, [houses, duel]);

  const winnerIndex = useMemo(
    () => resolveWinnerIndex(displayHouses, winningHouseNumber),
    [displayHouses, winningHouseNumber],
  );

  const settledRotation = useMemo(
    () => computeWheelRotation(displayHouses.length, winnerIndex),
    [displayHouses.length, winnerIndex],
  );

  const [rotation, setRotation] = useState(0);
  const wheelRef = useRef(null);
  const rafRef = useRef(null);
  const winnerIndexRef = useRef(-1);
  const houseCountRef = useRef(displayHouses.length);
  const landingDurationRef = useRef(landingDurationMs);
  const timelineEndRef = useRef(spinTimelineEndMs);
  const spinSeedRef = useRef(spinSeed);
  const sessionRef = useRef(null);
  const onSpinSettledRef = useRef(onSpinSettled);
  const totalSpinMsRef = useRef(totalSpinMs);

  useEffect(() => {
    onSpinSettledRef.current = onSpinSettled;
  }, [onSpinSettled]);

  useEffect(() => {
    winnerIndexRef.current = winnerIndex;
  }, [winnerIndex]);

  useEffect(() => {
    houseCountRef.current = displayHouses.length;
  }, [displayHouses.length]);

  useEffect(() => {
    landingDurationRef.current = landingDurationMs;
  }, [landingDurationMs]);

  useEffect(() => {
    timelineEndRef.current = spinTimelineEndMs;
  }, [spinTimelineEndMs]);

  useEffect(() => {
    spinSeedRef.current = spinSeed;
  }, [spinSeed]);

  useEffect(() => {
    totalSpinMsRef.current = totalSpinMs;
  }, [totalSpinMs]);

  const decelDurationMs = () => {
    const fromParent = Number(landingDurationRef.current);

    if (fromParent >= 6000) {
      return fromParent;
    }

    return Math.max(7500, Math.min(11_500, Number(totalSpinMsRef.current) || 12_000));
  };

  const applyRotation = (deg) => {
    if (wheelRef.current) {
      wheelRef.current.style.transform = `rotate3d(0, 0, 1, ${deg}deg)`;
    }
  };

  const beginDecel = (session, ts) => {
    const idx = winnerIndexRef.current;
    const count = houseCountRef.current;

    if (idx < 0 || count <= 0 || session.phase === "decel") {
      return;
    }

    const extraTurns = 7 + Math.floor(spinSeededUnit(spinSeedRef.current, 6) * 5);

    session.phase = "decel";
    session.decelFrom = session.angle;
    session.decelTo = computeLandingRotation(session.angle, count, idx, extraTurns);
    session.decelStartTs = ts;
    session.decelDurationMs = decelDurationMs();
    session.lastTickAngle = session.angle;
  };

  useLayoutEffect(() => {
    if (!spinning) {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }

      sessionRef.current = null;

      if (winnerIndex >= 0) {
        setRotation(settledRotation);
        applyRotation(settledRotation);
      }

      return;
    }

    resetSpinTickTracking(0);

    const startAngle = spinStartRotation(spinSeedRef.current);
    const startTs = performance.now();
    const rampMs = cruiseSpinRampMs(spinSeedRef.current);
    const omega = cruiseSpinSpeedDegPerMs(spinSeedRef.current);

    applyRotation(startAngle);

    sessionRef.current = {
      phase: "cruise",
      angle: startAngle,
      startTs,
      lastTs: startTs,
      rampMs,
      omega,
      decelFrom: 0,
      decelTo: 0,
      decelStartTs: 0,
      decelDurationMs: decelDurationMs(),
      settledNotified: false,
      lastTickAngle: startAngle,
    };

    const frame = (ts) => {
      const session = sessionRef.current;

      if (!session) {
        return;
      }

      const dt = Math.min(32, Math.max(0, ts - session.lastTs));
      session.lastTs = ts;

      const idx = winnerIndexRef.current;
      const cruiseElapsed = ts - session.startTs;

      if (session.phase === "cruise") {
        const ramp =
          cruiseElapsed < session.rampMs
            ? smoothstep01(cruiseElapsed / session.rampMs)
            : 1;
        session.angle += session.omega * ramp * dt;

        if (idx >= 0 && cruiseElapsed >= session.rampMs + 280) {
          beginDecel(session, ts);
        }
      }

      if (session.phase === "decel") {
        const elapsed = ts - session.decelStartTs;
        const t = Math.min(1, Math.max(0, elapsed / session.decelDurationMs));

        session.angle =
          session.decelFrom +
          (session.decelTo - session.decelFrom) * wheelFortuneDecelEase(t);

        if (t >= 1) {
          session.angle = session.decelTo;
          applyRotation(session.decelTo);
          syncSpinTicks(session.decelTo, houseCountRef.current);

          if (!session.settledNotified) {
            session.settledNotified = true;
            onSpinSettledRef.current?.();
          }

          sessionRef.current = null;
          return;
        }
      }

      applyRotation(session.angle);
      syncSpinTicks(session.angle, houseCountRef.current);
      session.lastTickAngle = session.angle;

      rafRef.current = requestAnimationFrame(frame);
    };

    rafRef.current = requestAnimationFrame(frame);

    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [spinning, totalSpinMs, landingDurationMs]);

  useEffect(() => {
    if (!spinning || winnerIndex < 0) {
      return;
    }

    const session = sessionRef.current;

    if (!session || session.phase !== "cruise") {
      return;
    }

    beginDecel(session, performance.now());
  }, [winnerIndex, spinning]);

  useEffect(() => {
    if (!spinning && winnerIndex >= 0) {
      applyRotation(settledRotation);
      setRotation(settledRotation);
    }
  }, [spinning, settledRotation, winnerIndex]);

  const cx = size / 2;
  const cy = size / 2;
  const ringWidth = 8;
  const sliceRadius = size / 2 - ringWidth;
  const innerRadius = size * 0.1;
  const sliceAngle = (2 * Math.PI) / displayHouses.length;
  const startOffset = -Math.PI / 2;

  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
    >
      <div
        ref={wheelRef}
        className="h-full w-full origin-center will-change-transform"
        style={{
          backfaceVisibility: "hidden",
          transform: "translateZ(0)",
          contain: "layout style paint",
        }}
      >
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="block h-full w-full"
          aria-hidden
        >
          {displayHouses.map((house, index) => {
            const start = startOffset + index * sliceAngle;
            const end = startOffset + (index + 1) * sliceAngle;
            const mid = (start + end) / 2;
            const labelRadius = sliceRadius * 0.62;
            const labelX = cx + labelRadius * Math.cos(mid);
            const labelY = cy + labelRadius * Math.sin(mid);
            const houseNum = Number(house.house_number) || 1;
            const visual = resolveHouseVisual(house, duel);
            const paletteHouse = !duel ? HOUSE_COLORS[houseNum - 1] : null;
            const fill = paletteHouse?.color ?? visual.color;
            const isWinner =
              !spinning &&
              winningHouseNumber != null &&
              houseNum === Number(winningHouseNumber);
            const isMine = lobbyMarkers && selectedSet.has(houseNum);
            const isFull = lobbyMarkers && fullSet.has(houseNum) && !isMine;
            const markerR = sliceMarkerRadius(size, sliceRadius);
            const markerX = cx + markerR * Math.cos(mid);
            const markerY = cy + markerR * Math.sin(mid);
            const showSliceLabel = !lobbyMarkers;

            const fillOpacity = lobbyMarkers
              ? 1
              : house.wheelOpacity ?? (house.empty ? 0.65 : 1);

            let sliceStroke = isWinner ? "#fbbf24" : "#ffffff";
            let sliceStrokeWidth = isWinner ? 3 : 2.5;

            if (lobbyMarkers) {
              if (isFull) {
                sliceStroke = "#b91c1c";
                sliceStrokeWidth = 3;
              } else if (isMine) {
                sliceStroke = "#10b981";
                sliceStrokeWidth = 3.5;
              }
            }

            const badgeR = Math.max(10, size * 0.042);

            return (
              <g key={`${house.house_number ?? index}-${house.house_name ?? index}`}>
                <path
                  d={slicePath(cx, cy, sliceRadius, start, end)}
                  fill={fill}
                  fillOpacity={fillOpacity}
                  stroke={sliceStroke}
                  strokeWidth={sliceStrokeWidth}
                >
                  <title>
                    {visual.name}
                    {isFull ? " — full" : isMine ? " — your color" : ""}
                  </title>
                </path>
                {showSliceLabel && (
                  <text
                    x={labelX}
                    y={labelY}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={Math.max(9, size * 0.038)}
                    fontWeight="700"
                    fill={labelTextColor(fill)}
                    style={{ pointerEvents: "none", userSelect: "none" }}
                  >
                    {visual.abbrev}
                  </text>
                )}
                {isMine && (
                  <g style={{ pointerEvents: "none" }}>
                    <circle
                      cx={markerX}
                      cy={markerY}
                      r={badgeR}
                      fill="#ffffff"
                      stroke="#10b981"
                      strokeWidth={2.5}
                    />
                    <text
                      x={markerX}
                      y={markerY + 1}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize={Math.max(11, size * 0.045)}
                      fontWeight="800"
                      fill="#059669"
                    >
                      ✓
                    </text>
                  </g>
                )}
                {isFull && (
                  <g style={{ pointerEvents: "none" }}>
                    <circle
                      cx={markerX}
                      cy={markerY}
                      r={badgeR}
                      fill="#ffffff"
                      stroke="#b91c1c"
                      strokeWidth={2.5}
                    />
                    <text
                      x={markerX}
                      y={markerY + 1}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize={Math.max(12, size * 0.048)}
                      fontWeight="800"
                      fill="#b91c1c"
                    >
                      ✕
                    </text>
                  </g>
                )}
              </g>
            );
          })}
          <circle
            cx={cx}
            cy={cy}
            r={size / 2 - ringWidth / 2}
            fill="none"
            stroke="#1f2937"
            strokeWidth={ringWidth}
          />
          <circle
            cx={cx}
            cy={cy}
            r={innerRadius}
            fill="#ffffff"
            stroke="#e5e7eb"
            strokeWidth={2}
          />
        </svg>
      </div>
    </div>
  );
}
