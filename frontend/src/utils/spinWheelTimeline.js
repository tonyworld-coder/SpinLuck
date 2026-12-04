/** Deterministic 0..1 from spin seed + salt (same on every device). */
export function spinSeededUnit(spinSeed, salt = 0) {
  let n = Number(spinSeed);

  if (!Number.isFinite(n)) {
    n = 0;
  }

  let x = (Math.abs(Math.trunc(n)) ^ salt) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 2246822507);
  x = Math.imul(x ^ (x >>> 13), 3266489909);

  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

export function smoothstep01(t) {
  const u = Math.min(1, Math.max(0, t));

  return u * u * (3 - 2 * u);
}

/**
 * Classic fortune-wheel deceleration (0..1 progress → 0..1 rotation fraction).
 * Fast cruise in the middle, long smooth stop — matches typical prize-wheel plugins.
 */
export function wheelFortuneDecelEase(t) {
  const u = Math.min(1, Math.max(0, t));

  if (u <= 0.12) {
    return smoothstep01(u / 0.12) * 0.06;
  }

  if (u <= 0.58) {
    const v = (u - 0.12) / 0.46;

    return 0.06 + v * 0.64;
  }

  const v = (u - 0.58) / 0.42;

  return 0.7 + 0.3 * (1 - Math.pow(1 - v, 4.2));
}

/** Cruise speed (deg/ms) while waiting for the winning slice from the server. */
export function cruiseSpinSpeedDegPerMs(spinSeed) {
  const unit = spinSeededUnit(spinSeed, 11);

  return 0.48 + unit * 0.14;
}

/** Ramp-in for cruise (ms). */
export function cruiseSpinRampMs(spinSeed) {
  const unit = spinSeededUnit(spinSeed, 19);

  return 380 + Math.floor(unit * 220);
}
