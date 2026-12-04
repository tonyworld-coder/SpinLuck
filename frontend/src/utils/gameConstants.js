/** Legacy fallback when no game slot colors are loaded. */
export const DUEL_HOUSE_COLORS = [
  { number: 1, name: "Red", color: "#C10020", abbrev: "RED" },
  { number: 2, name: "Blue", color: "#00538A", abbrev: "BLU" },
];

export const HOUSE_COLORS = [
  { number: 1, name: "Red", color: "#C10020", abbrev: "RED" },
  { number: 2, name: "Blue", color: "#00538A", abbrev: "BLU" },
  { number: 3, name: "Green", color: "#007D34", abbrev: "GRN" },
  { number: 4, name: "Yellow", color: "#FFB300", abbrev: "YEL" },
  { number: 5, name: "Purple", color: "#5B2C6F", abbrev: "PUR" },
  { number: 6, name: "Orange", color: "#FF6800", abbrev: "ORG" },
  { number: 7, name: "Black", color: "#1F1F1F", abbrev: "BLK" },
  { number: 8, name: "Brown", color: "#6B4423", abbrev: "BRN" },
  { number: 9, name: "Cyan", color: "#00B4D8", abbrev: "CYN" },
  { number: 10, name: "Magenta", color: "#D81B8C", abbrev: "MAG" },
];

/** Colors eligible for random 2-Players Game pairs (matches backend duelPalette). */
export const DUEL_RANDOM_PALETTE = [
  ...HOUSE_COLORS,
  { number: 11, name: "Pink", color: "#FF4DA6", abbrev: "PNK" },
];

function abbrevForColorName(name) {
  const match = DUEL_RANDOM_PALETTE.find((c) => c.name === name);

  return match?.abbrev ?? String(name || "CLR").slice(0, 3).toUpperCase();
}

/** Seeded random pair for duel matchmaking preview (two distinct colors). */
export function pickRandomDuelColorPair(seed = 0) {
  const palette = DUEL_RANDOM_PALETTE;

  if (palette.length < 2) {
    return [...DUEL_HOUSE_COLORS];
  }

  let state = (Math.abs(Math.trunc(Number(seed) || 0)) >>> 0) || 1;

  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;

    return state;
  };

  const firstIndex = next() % palette.length;
  let secondIndex = next() % palette.length;

  while (secondIndex === firstIndex) {
    secondIndex = next() % palette.length;
  }

  const a = palette[firstIndex];
  const b = palette[secondIndex];

  return [
    { number: 1, name: a.name, color: a.color, abbrev: a.abbrev },
    { number: 2, name: b.name, color: b.color, abbrev: b.abbrev },
  ];
}

/** Duel slot id (1 or 2) from API config or waiting-lobby payload. */
export function duelColorSlotNumber(entry) {
  const n = Number(entry?.house_number ?? entry?.number);

  return Number.isFinite(n) ? n : 0;
}

export function mapApiDuelColors(duelColors) {
  if (!Array.isArray(duelColors) || duelColors.length < 2) {
    return null;
  }

  const mapped = duelColors.map((entry) => ({
    number: duelColorSlotNumber(entry),
    name: entry.name,
    color: entry.color,
    abbrev: abbrevForColorName(entry.name),
  }));

  if (mapped.some((h) => h.number < 1) || mapped.length < 2) {
    return null;
  }

  return mapped;
}

export function getHouseColorByNumber(houseNumber, { duel = false, house = null } = {}) {
  const palette = duel ? DUEL_HOUSE_COLORS : HOUSE_COLORS;
  const index = (Number(houseNumber) || 1) - 1;
  const canonical = palette[index] ?? palette[0];

  // Mega / admin lobbies: stable Kelly palette by house_number (matches join buttons).
  if (!duel) {
    return {
      ...canonical,
      number: Number(houseNumber) || canonical.number,
    };
  }

  if (house?.color) {
    const num = Number(houseNumber) || Number(house.house_number) || 1;
    const name = house.house_name ?? house.name ?? canonical.name;

    return {
      number: num,
      name,
      color: house.color,
      abbrev: house.abbrev ?? abbrevForColorName(name),
    };
  }

  return {
    ...canonical,
    number: Number(houseNumber) || canonical.number,
  };
}

/** Production label: color name + stable house slot id. */
export function formatHouseLabel(houseNumber, style = "full", { duel = false, house = null } = {}) {
  const houseMeta = getHouseColorByNumber(houseNumber, { duel, house });

  if (style === "name") {
    return houseMeta.name;
  }

  if (style === "number") {
    return `House ${houseMeta.number}`;
  }

  if (style === "abbrev") {
    return houseMeta.abbrev;
  }

  return `${houseMeta.name} · House ${houseMeta.number}`;
}

export function formatNaira(amount) {
  return `₦${Number(amount).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export function getUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

export function isAdmin() {
  return getUser()?.role === "admin";
}

export function isEmailVerified(user = getUser()) {
  if (!user) return false;
  if (user.role === "admin") return true;
  return Boolean(user.email_verified_at);
}

export const LOBBY_RECENT_HOURS = 48;

export const PRE_START_SECONDS = Number(
  import.meta.env.VITE_PRE_START_SECONDS ?? 45,
);

/** @deprecated Legacy — production lobbies use join_deadline_at */
export const LOBBY_COUNTDOWN_SECONDS = Number(
  import.meta.env.VITE_LOBBY_COUNTDOWN_SECONDS ?? 300,
);

/** @deprecated Production requires full lobby */
export const MIN_PLAYERS = Number(import.meta.env.VITE_MIN_PLAYERS ?? 2);

/** Wheel spin animation length (ms). */
export const SPIN_DURATION_MS = Number(
  import.meta.env.VITE_SPIN_DURATION_MS ?? 12000,
);

/** Minimum spin time when the page catches a round already in progress. */
export const MIN_CATCHUP_SPIN_MS = Number(
  import.meta.env.VITE_MIN_CATCHUP_SPIN_MS ?? 9000,
);

/** If a spin finished within this window, still play catch-up animation (slow hosting polls). */
export const RECENT_SPIN_CATCHUP_MS = Number(
  import.meta.env.VITE_RECENT_SPIN_CATCHUP_MS ?? 180000,
);

export function formatCountdown(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));

  if (total < 60) {
    return `${total}s`;
  }

  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;

  const parts = [];

  if (days > 0) {
    parts.push(`${days}d`);
  }

  if (hours > 0 || days > 0) {
    parts.push(`${hours}h`);
  }

  parts.push(`${mins}m`);
  parts.push(`${secs}s`);

  return parts.join(" ");
}

/** Short human label for countdown subtitles (e.g. "about 2 hours", "5 days"). */
export function formatCountdownHint(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));

  if (total < 60) {
    return `${total} second${total === 1 ? "" : "s"}`;
  }

  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const mins = Math.floor((total % 3600) / 60);

  if (days > 0) {
    const dayLabel = `${days} day${days === 1 ? "" : "s"}`;

    if (hours > 0 && mins > 0) {
      return `${dayLabel} ${hours} hour${hours === 1 ? "" : "s"} ${mins} min`;
    }

    if (hours > 0) {
      return `${dayLabel} ${hours} hour${hours === 1 ? "" : "s"}`;
    }

    if (mins > 0) {
      return `${dayLabel} ${mins} min`;
    }

    return dayLabel;
  }

  if (hours > 0 && mins > 0) {
    return `${hours} hour${hours === 1 ? "" : "s"} ${mins} min`;
  }

  if (hours > 0) {
    return `${hours} hour${hours === 1 ? "" : "s"}`;
  }

  return `${mins} minute${mins === 1 ? "" : "s"}`;
}
