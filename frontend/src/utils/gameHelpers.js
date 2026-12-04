import {
  formatCountdownHint,
  formatNaira,
  getHouseColorByNumber,
  HOUSE_COLORS,
  mapApiDuelColors,
} from "./gameConstants";
import { hydrateDuelGameColors } from "./duelDisplayColors";

const LOBBY_OPEN_STATUSES = ["waiting", "lobby_open", "countdown"];

/** Return color house slots from a game API object (supports old + new keys). */
export function getGameHouseSlots(game) {
  const slots = game?.house_slots ?? game?.houseSlots;

  if (Array.isArray(slots) && slots.length > 0) {
    return slots;
  }

  return [];
}

export function synthesizeStageHouses(game, stageNum) {
  const houseCount = Number(game?.houses) || HOUSE_COLORS.length;

  return HOUSE_COLORS.slice(0, houseCount).map((house) => ({
    stage: stageNum,
    house_number: house.number,
    house_name: house.name,
    color: house.color,
    current_players: 0,
    max_players: 0,
    status: "open",
  }));
}

function normalizeHouse(house, stageNum, { mutingActive = false, duel = false } = {}) {
  const occupied = Number(house.current_players) > 0;
  const houseNumber = Number(house.house_number) || 1;

  if (duel) {
    if (house.color) {
      const canonical = getHouseColorByNumber(houseNumber, { house, duel: true });

      return {
        ...house,
        stage: Number(house.stage ?? stageNum),
        house_name: house.house_name ?? house.name ?? canonical.name,
        color: house.color,
        abbrev: house.abbrev ?? canonical.abbrev,
        occupied,
        empty: !occupied,
        wheelOpacity: mutingActive && !occupied ? 0.65 : 1,
      };
    }

    return {
      ...house,
      stage: Number(house.stage ?? stageNum),
      house_name: house.house_name ?? house.name ?? `Side ${houseNumber}`,
      color: house.color ?? "#94a3b8",
      abbrev: house.abbrev ?? "—",
      occupied,
      empty: !occupied,
      wheelOpacity: mutingActive && !occupied ? 0.65 : 1,
    };
  }

  const canonical = getHouseColorByNumber(houseNumber, { duel: false });

  return {
    ...house,
    stage: Number(house.stage ?? stageNum),
    house_name: canonical.name,
    color: canonical.color,
    abbrev: canonical.abbrev,
    occupied,
    empty: !occupied,
    // Only dim eliminated/empty houses once the game is running so colors
    // (especially Black) stay true during the lobby/join phase.
    wheelOpacity: mutingActive && !occupied ? 0.65 : 1,
  };
}

function matchesHouseId(house, id) {
  return Number(house.id) === Number(id);
}

function getRoundForStage(game, stageNum) {
  return (game?.rounds ?? []).find((round) => Number(round.stage) === stageNum);
}

export function getOccupiedHouseIdsForStage(game, stageNum) {
  const map =
    game?.occupied_house_ids_by_stage ?? game?.occupiedHouseIdsByStage ?? {};
  const ids = map[stageNum] ?? map[String(stageNum)];

  return Array.isArray(ids) ? ids.map(Number) : [];
}

function getSpinPoolIdsForStage(game, stageNum) {
  const round = getRoundForStage(game, stageNum);
  const pool = round?.spin_pool_house_ids ?? round?.spinPoolHouseIds;

  return Array.isArray(pool) ? pool.map(Number) : [];
}

function sortHouses(houses) {
  return [...houses].sort(
    (a, b) => Number(a.house_number) - Number(b.house_number),
  );
}

function megaHouseCount(game) {
  return Number(game?.houses) || HOUSE_COLORS.length;
}

function resolveMegaSlotHouseNumber(slot) {
  const num = Number(slot?.house_number);

  if (num >= 1 && num <= HOUSE_COLORS.length) {
    return num;
  }

  return 0;
}

function houseSlotsByNumber(game, stageNum) {
  const byNumber = new Map();

  getGameHouseSlots(game)
    .filter((h) => Number(h.stage) === stageNum)
    .forEach((slot) => {
      const num = resolveMegaSlotHouseNumber(slot);

      if (!num) {
        return;
      }

      byNumber.set(num, { ...slot, house_number: num });
    });

  return byNumber;
}

/** Wheel + lobby: one slice per palette slot, merged with API occupancy. */
function mergeMegaStageHousesWithPalette(game, stageNum, { mutingActive = false } = {}) {
  const count = megaHouseCount(game);
  const byNumber = houseSlotsByNumber(game, stageNum);

  return HOUSE_COLORS.slice(0, count).map((canonical) => {
    const slot = byNumber.get(canonical.number);
    const row =
      slot ??
      {
        stage: stageNum,
        house_number: canonical.number,
        house_name: canonical.name,
        color: canonical.color,
        current_players: 0,
        max_players: 1,
        status: "open",
      };

    return normalizeHouse(row, stageNum, { mutingActive, duel: false });
  });
}

function getAllStageHouses(game, stageNum) {
  const mutingActive = ["running", "completed"].includes(game?.status);
  const duel = isDuelGame(game);
  const gameForSlots = duel ? hydrateDuelGameColors(game) : game;

  if (!duel) {
    return mergeMegaStageHousesWithPalette(gameForSlots, stageNum, { mutingActive });
  }

  let allStageHouses = getGameHouseSlots(gameForSlots)
    .filter((h) => Number(h.stage) === stageNum)
    .map((house) => normalizeHouse(house, stageNum, { mutingActive, duel }));

  if (allStageHouses.length === 0) {
    allStageHouses = [
      {
        stage: stageNum,
        house_number: 1,
        house_name: "Side 1",
        color: "#94a3b8",
        current_players: 0,
        max_players: 1,
        status: "open",
      },
      {
        stage: stageNum,
        house_number: 2,
        house_name: "Side 2",
        color: "#64748b",
        current_players: 0,
        max_players: 1,
        status: "open",
      },
    ].map((house) => normalizeHouse(house, stageNum, { mutingActive, duel: true }));
  }

  return sortHouses(allStageHouses);
}

/** All houses for the wheel — empty houses shown muted. */
export function getWheelHousesForStage(game, stage = null) {
  const stageNum = Number(stage ?? game?.current_stage ?? 1);

  return getAllStageHouses(game, stageNum);
}

/** Pseudo-random flip from one or more numeric seeds (stable for the same inputs). */
export function shouldSwapDuelColorOrder(...parts) {
  let mixed = 2166136261;

  for (const part of parts) {
    const n = Math.abs(Math.trunc(Number(part) || 0));

    mixed ^= n;
    mixed = Math.imul(mixed, 16777619);
  }

  return (mixed & 1) === 1;
}

/**
 * Picker / stake tiles — Side 1 left, Side 2 right (house_number ascending).
 */
export function getDuelPickerHouseOrder(houses, _gameId) {
  return sortHouses(houses);
}

/** @deprecated use getDuelPickerHouseOrder or getDuelSpinnerSliceHouseOrder */
export function getDuelWheelHouseOrder(houses, gameId) {
  return getDuelPickerHouseOrder(houses, gameId);
}

/**
 * Spinner slice order — pairs with {@link SpinnerWheel} start offset −π/2 (index 0 = right half, index 1 = left).
 * Side 1 stays on the left to match {@link getDuelPickerHouseOrder} tiles.
 */
export function getDuelSpinnerSliceHouseOrder(houses, _gameId) {
  const sorted = getDuelPickerHouseOrder(houses, _gameId);

  if (sorted.length !== 2) {
    return sorted;
  }

  return [sorted[1], sorted[0]];
}

/** Display order for duel pickers — slot 1 then slot 2 (matches spinner). */
export function getDuelColorsDisplayOrder(colors) {
  if (!Array.isArray(colors) || colors.length !== 2) {
    return colors ?? [];
  }

  return [...colors].sort(
    (a, b) =>
      Number(a.number ?? a.house_number) - Number(b.number ?? b.house_number),
  );
}

/** @deprecated Use getWheelHousesForStage */
export function getActiveHousesForWheel(game, stage = null) {
  return getWheelHousesForStage(game, stage);
}

export function getStageOneHouses(game) {
  if (isDuelGame(game)) {
    return getGameHouseSlots(game).filter((h) => Number(h.stage) === 1);
  }

  return mergeMegaStageHousesWithPalette(game, 1, { mutingActive: false });
}

/**
 * Force stable Kelly palette on every mega lobby client (same for all users).
 * Duels keep server-assigned pair colors.
 */
export function canonicalizeMegaGameHouseSlots(game) {
  if (!game || isDuelGame(game)) {
    return game;
  }

  const stages = Number(game.stages) || 1;
  const slots = [];

  for (let stage = 1; stage <= stages; stage += 1) {
    slots.push(...mergeMegaStageHousesWithPalette(game, stage, { mutingActive: false }));
  }

  return {
    ...game,
    house_slots: slots,
    houseSlots: slots,
  };
}

export function isHouseSlotJoinable(house) {
  if (!house) {
    return false;
  }

  const max = Number(house.max_players);
  const capacity = max > 0 ? max : 1;

  return (
    house.status === "open" &&
    Number(house.current_players ?? 0) < capacity
  );
}

/** Player seats allowed on each color/house in the current lobby. */
export function inferLobbySeatsPerColor(gameOrPlan, wheelHouses = null) {
  const slots = Array.isArray(wheelHouses) && wheelHouses.length > 0 ? wheelHouses : null;

  if (slots) {
    const caps = slots
      .map((h) => Number(h.max_players))
      .filter((n) => Number.isFinite(n) && n > 0);

    if (caps.length > 0) {
      const min = Math.min(...caps);
      const max = Math.max(...caps);

      return min === max ? min : max;
    }
  }

  const houseCount = Number(gameOrPlan?.houses ?? 0);
  const maxPlayers = Number(gameOrPlan?.max_players ?? 0);

  if (houseCount > 0 && maxPlayers > 0 && maxPlayers % houseCount === 0) {
    return maxPlayers / houseCount;
  }

  return 1;
}

export function countColorsWithPlayers(wheelHouses) {
  if (!Array.isArray(wheelHouses)) {
    return 0;
  }

  return wheelHouses.filter((h) => Number(h.current_players) > 0).length;
}

/** Shared / mega / sampled lobbies where player count can differ from colors taken. */
export function usesMultiSeatColorLobby(game, wheelHouses = null) {
  if (!game || isDuelGame(game)) {
    return false;
  }

  const model = getPlanPrizeModel(game);

  if (model === "shared" || model === "mega" || model === "sampled") {
    return true;
  }

  return inferLobbySeatsPerColor(game, wheelHouses) > 1;
}

/** Wheel area caption — distinguishes colors taken vs players joined. */
export function formatWheelLobbyColorLine(wheelHouses, { seatsPerColor = null } = {}) {
  const total = wheelHouses?.length ?? 0;
  const taken = countColorsWithPlayers(wheelHouses);
  const open = Math.max(0, total - taken);
  const seats = seatsPerColor ?? inferLobbySeatsPerColor(null, wheelHouses);

  if (total === 0) {
    return "";
  }

  const takenLabel = `${taken} of ${total} color${total === 1 ? "" : "s"} taken`;

  if (open > 0) {
    const openLabel = `${open} open color${open === 1 ? "" : "s"}`;

    if (seats > 1) {
      return `${takenLabel} · ${openLabel} · up to ${seats} players per color`;
    }

    return `${takenLabel} · ${openLabel}`;
  }

  if (seats > 1) {
    return `${takenLabel} · all colors have players · up to ${seats} per color`;
  }

  return `${takenLabel} · all colors have players`;
}

/** Compact segment for the countdown banner. */
export function formatLobbyColorProgressSnippet(wheelHouses) {
  const total = wheelHouses?.length ?? 0;
  const taken = countColorsWithPlayers(wheelHouses);

  if (total === 0) {
    return "";
  }

  return `${taken}/${total} colors taken`;
}

export function getPlanStageConfigs(plan) {
  if (Array.isArray(plan?.stage_configs)) {
    return plan.stage_configs;
  }

  if (Array.isArray(plan?.stageConfigs)) {
    return plan.stageConfigs;
  }

  return [];
}

export function getPlanStageCount(plan) {
  const configs = getPlanStageConfigs(plan);

  if (configs.length > 0) {
    return configs.length;
  }

  if (Array.isArray(plan?.stages)) {
    return plan.stages.length;
  }

  return Number(plan?.stages) || 1;
}

export function isLobbyOpenStatus(status) {
  return LOBBY_OPEN_STATUSES.includes(status);
}

export function getJoinDeadlineTimestamp(game) {
  if (game?.join_deadline_at) {
    return new Date(game.join_deadline_at).getTime();
  }

  if (game?.countdown_started_at && game?.countdown_seconds) {
    const startedAt = new Date(game.countdown_started_at).getTime();

    return startedAt + Number(game.countdown_seconds) * 1000;
  }

  return null;
}

export function getJoinDeadlineRemaining(game) {
  const endsAt = getJoinDeadlineTimestamp(game);

  if (!endsAt || !isLobbyOpenStatus(game?.status)) {
    return 0;
  }

  return Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
}

export function getPreStartTimestamp(game) {
  if (game?.status !== "starting" || !game?.starts_at) {
    return null;
  }

  return new Date(game.starts_at).getTime();
}

export function getPreStartRemaining(game) {
  const startsAt = getPreStartTimestamp(game);

  if (!startsAt) {
    return 0;
  }

  return Math.max(0, Math.ceil((startsAt - Date.now()) / 1000));
}

/** @deprecated Use getJoinDeadlineRemaining for lobby open phase */
export function getCountdownRemaining(game) {
  if (game?.status === "starting") {
    return getPreStartRemaining(game);
  }

  return getJoinDeadlineRemaining(game);
}

/** @deprecated */
export function getCountdownEndTimestamp(game) {
  if (game?.status === "starting") {
    return getPreStartTimestamp(game);
  }

  return getJoinDeadlineTimestamp(game);
}

export function playerSeatCount(game) {
  if (!game) return 0;
  if (game.my_seat_count != null) {
    return Number(game.my_seat_count) || 0;
  }
  return game.joined ? 1 : 0;
}

export function gameAllowsMultiSeat(game) {
  return Boolean(game?.allow_multi_seat);
}

export function canJoinGame(game) {
  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem("user");
      const parsed = raw ? JSON.parse(raw) : null;

      if (parsed?.role === "admin") {
        return false;
      }
    } catch {
      // ignore
    }
  }

  if (!game || game.players_joined >= game.max_players) {
    return false;
  }

  if (!isLobbyOpenStatus(game.status)) {
    return false;
  }

  if (getJoinDeadlineRemaining(game) <= 0) {
    return false;
  }

  const seats = playerSeatCount(game);
  if (seats > 0) {
    if (gameAllowsMultiSeat(game) && seats < 2) {
      return true;
    }
    return false;
  }

  return true;
}

export function isGameFull(game) {
  return Number(game?.players_joined ?? 0) >= Number(game?.max_players ?? 0);
}

export const COUNTDOWN_URGENT_SECONDS = Number(
  import.meta.env.VITE_COUNTDOWN_URGENT_SECONDS ?? 15,
);

export function isCountdownUrgent(seconds) {
  return Number(seconds) > 0 && Number(seconds) <= COUNTDOWN_URGENT_SECONDS;
}

export function buildWheelGradient(houses) {
  if (!houses?.length) {
    return HOUSE_COLORS.map(
      (house, index) =>
        `${house.color} ${index * (360 / HOUSE_COLORS.length)}deg ${(index + 1) * (360 / HOUSE_COLORS.length)}deg`,
    ).join(", ");
  }

  const slice = 360 / houses.length;

  return houses
    .map((house, index) => {
      const color = house.color || HOUSE_COLORS[(Number(house.house_number) || 1) - 1]?.color || "#94a3b8";

      return `${color} ${index * slice}deg ${(index + 1) * slice}deg`;
    })
    .join(", ");
}

export function getWheelBackgroundStyle(gradient) {
  if (!gradient || gradient.startsWith("#")) {
    return { background: gradient || "#e5e7eb" };
  }

  return { background: `conic-gradient(from -90deg, ${gradient})` };
}

const JOIN_WINDOW_SECONDS = {
  10: 7200,
  20: 14400,
  50: 21600,
  100: 43200,
  250: 64800,
  500: 86400,
  1000: 172800,
  2500: 216000,
  5000: 259200,
  10000: 259200,
};

const PLAN_ZONE_LIMITS = [
  { zone: "Quick", max: 100 },
  { zone: "Room", max: 1000 },
  { zone: "Growth", max: 10000 },
  { zone: "Large", max: 100000 },
  { zone: "Mega", max: Infinity },
];

export function getPlanZone(maxPlayers) {
  const max = Number(maxPlayers) || 0;

  for (const tier of PLAN_ZONE_LIMITS) {
    if (max <= tier.max) {
      return tier.zone;
    }
  }

  return "Mega";
}

export function groupPlansByZone(plans = []) {
  const sorted = [...plans].sort(
    (a, b) => Number(a.max_players) - Number(b.max_players),
  );
  const groups = new Map();

  for (const plan of sorted) {
    const zone = getPlanZone(plan.max_players);
    if (!groups.has(zone)) {
      groups.set(zone, []);
    }
    groups.get(zone).push(plan);
  }

  return PLAN_ZONE_LIMITS.map(({ zone }) => ({
    zone,
    plans: groups.get(zone) ?? [],
  })).filter((entry) => entry.plans.length > 0);
}

export function getJoinWindowSeconds(maxPlayers) {
  const max = Number(maxPlayers);
  const windows = JOIN_WINDOW_SECONDS;

  if (windows[max]) {
    return windows[max];
  }

  const keys = Object.keys(windows)
    .map(Number)
    .sort((a, b) => a - b);

  for (let i = keys.length - 1; i >= 0; i -= 1) {
    if (max >= keys[i]) {
      return windows[keys[i]];
    }
  }

  return windows[1000];
}

export function getJoinWindowLabel(maxPlayers) {
  return formatCountdownHint(getJoinWindowSeconds(maxPlayers));
}

const SCHEDULED_DRAW_MIN_DAYS = {
  10000: 3,
  100000: 7,
  1000000: 14,
};

const SCHEDULED_DRAW_RECOMMENDED = {
  10000: { min: 3, max: 7 },
  100000: { min: 7, max: 14 },
  1000000: { min: 14, max: 30 },
};

const SCHEDULED_DRAW_FROM = 10000;

function resolvePlanTier(maxPlayers) {
  const max = Number(maxPlayers);
  const tiers = [1000000, 100000, 10000].filter((tier) => max >= tier);

  return tiers[0] ?? null;
}

export function requiresScheduledDraw(maxPlayers) {
  return Number(maxPlayers) >= SCHEDULED_DRAW_FROM;
}

export function getScheduledDrawMinDays(maxPlayers) {
  const tier = resolvePlanTier(maxPlayers);

  return tier ? SCHEDULED_DRAW_MIN_DAYS[tier] : 0;
}

export function getScheduledDrawRecommendedRange(maxPlayers) {
  const tier = resolvePlanTier(maxPlayers);

  if (!tier) {
    return null;
  }

  return SCHEDULED_DRAW_RECOMMENDED[tier];
}

export function getScheduledDrawGuidance(maxPlayers) {
  const range = getScheduledDrawRecommendedRange(maxPlayers);
  const minDays = getScheduledDrawMinDays(maxPlayers);

  if (!range) {
    return null;
  }

  return {
    minDays,
    recommendedMin: range.min,
    recommendedMax: range.max,
    label: `${range.min}–${range.max} days`,
  };
}

export function toDatetimeLocalValue(date) {
  const d = new Date(date);
  const pad = (value) => String(value).padStart(2, "0");

  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function getMinScheduledDrawDatetimeLocal(maxPlayers) {
  const minDays = getScheduledDrawMinDays(maxPlayers);

  if (!minDays) {
    return "";
  }

  const earliest = new Date();
  earliest.setDate(earliest.getDate() + minDays);

  return toDatetimeLocalValue(earliest);
}

export function isScheduledDrawTooSoon(maxPlayers, datetimeLocalValue) {
  if (!datetimeLocalValue || !requiresScheduledDraw(maxPlayers)) {
    return false;
  }

  const minDays = getScheduledDrawMinDays(maxPlayers);
  const chosen = new Date(datetimeLocalValue);
  const earliest = new Date();
  earliest.setDate(earliest.getDate() + minDays);

  return chosen < earliest;
}

export function formatDeadlineLabel(isoString) {
  if (!isoString) return "";

  return new Date(isoString).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export const DEFAULT_GAME_ENTRY_FEE = 100;
export const ALLOWED_GAME_ENTRY_FEES = [100, 200, 500, 1000];

/** Auto title for admin-created games (plan size + stake). */
export function buildDefaultGameTitle(maxPlayers, entryFee = DEFAULT_GAME_ENTRY_FEE) {
  const max = Number(maxPlayers) || 0;
  const entry = Number(entryFee) || DEFAULT_GAME_ENTRY_FEE;

  if (max <= 0) {
    return "SpinLuck Game";
  }

  return `${max.toLocaleString()} Player Draw · ${formatNaira(entry)} Stake`;
}

const MILLION_MAX_PLAYERS = 1_000_000;
const PRIZE_REFERENCE_ENTRY = 200;
const MILLION_WINNER_AT_REFERENCE = 500_000;
const MILLION_RUNNER_AT_REFERENCE = 50_000;

/**
 * Prize preview when the lobby fills (entry × max_players).
 * 1M-player games use fixed shares (₦500k / ₦50k at ₦200 entry).
 */
export function getLobbyPrizeBreakdown({
  entryFee = 100,
  maxPlayers,
  winnerCount = 0,
  runnerUpCount = 0,
  winnerPercentage = 0,
  runnerPercentage = 0,
  platformPercentage = 0,
}) {
  const entry = Number(entryFee) || 0;
  const max = Number(maxPlayers) || 0;
  const pool = entry * max;
  const platformPct = Number(platformPercentage) || 0;
  const platformAmount = (pool * platformPct) / 100;
  const winners = Number(winnerCount) || 0;
  const runners = Number(runnerUpCount) || 0;

  if (max === MILLION_MAX_PLAYERS) {
    const scale = entry / PRIZE_REFERENCE_ENTRY;

    return {
      pool,
      platformPct,
      platformAmount,
      winnerCount: winners,
      runnerUpCount: runners,
      winnerEach: MILLION_WINNER_AT_REFERENCE * scale,
      runnerEach: runners > 0 ? MILLION_RUNNER_AT_REFERENCE * scale : 0,
    };
  }

  const winnerPool = (pool * (Number(winnerPercentage) || 0)) / 100;
  const runnerPool = (pool * (Number(runnerPercentage) || 0)) / 100;

  return {
    pool,
    platformPct,
    platformAmount,
    winnerCount: winners,
    runnerUpCount: runners,
    winnerEach: winners > 0 ? winnerPool / winners : 0,
    runnerEach: runners > 0 ? runnerPool / runners : 0,
  };
}

export function findPlanForGame(game, plans = []) {
  if (game?.plan?.max_players != null) {
    return game.plan;
  }

  const max = Number(game?.max_players);
  if (!max || !Array.isArray(plans)) {
    return null;
  }

  return plans.find((plan) => Number(plan?.max_players) === max) ?? null;
}

export function getGamePrizeBreakdown(game, plans = []) {
  const plan = findPlanForGame(game, plans);

  return getLobbyPrizeBreakdown({
    entryFee: game?.entry_fee,
    maxPlayers: game?.max_players,
    winnerCount: game?.winner_count ?? plan?.winner_count,
    runnerUpCount: game?.runner_up_count ?? plan?.runner_up_count,
    winnerPercentage: game?.winner_percentage ?? plan?.winner_percentage,
    runnerPercentage: game?.runner_percentage ?? plan?.runner_percentage,
    platformPercentage: game?.platform_percentage ?? plan?.platform_percentage,
  });
}

export function getPlanPrizeBreakdown(plan, entryFee = PRIZE_REFERENCE_ENTRY) {
  return getLobbyPrizeBreakdown({
    entryFee,
    maxPlayers: plan?.max_players,
    winnerCount: plan?.winner_count,
    runnerUpCount: plan?.runner_up_count,
    winnerPercentage: plan?.winner_percentage,
    runnerPercentage: plan?.runner_percentage,
    platformPercentage: plan?.platform_percentage,
  });
}

/** Mega draw: one spin, random winners from draw color + runner-ups from other colors (10k+). */
/** Stage-1 duel colors from a game payload (house_slots / houseSlots). */
export function getDuelColorsFromGame(game) {
  const slots = getGameHouseSlots(game).filter((h) => Number(h.stage ?? 1) === 1);

  if (slots.length < 2) {
    return null;
  }

  return mapApiDuelColors(
    slots.map((slot) => ({
      house_number: slot.house_number,
      name: slot.house_name ?? slot.name,
      color: slot.color,
    })),
  );
}

export function isDuelGame(gameOrPlan) {
  if (!gameOrPlan) {
    return false;
  }

  if (gameOrPlan.is_duel === true || gameOrPlan.is_duel === 1) {
    return true;
  }

  return Number(gameOrPlan?.max_players ?? 0) === 2 && Number(gameOrPlan?.stages ?? 1) === 1;
}

/** Lobby “Create game” plan picker — duels use the dedicated 2-Players flow. */
export function plansForLobbyCreation(plans = []) {
  return plans.filter((plan) => {
    if (plan?.is_duel === true || plan?.is_duel === 1) {
      return false;
    }

    if (Number(plan?.max_players) === 2) {
      return false;
    }

    return !isDuelGame(plan);
  });
}

export const MEGA_LOTTERY_MIN_PLAYERS = 10_000;

export const ROOM_LOTTERY_MIN_PLAYERS = 250;

export const ROOM_LOTTERY_MAX_PLAYERS = 5000;

export function isMegaLotteryGame(gameOrPlan) {
  const max = Number(gameOrPlan?.max_players ?? 0);
  const stages = Number(gameOrPlan?.stages ?? 1);
  const runners = Number(gameOrPlan?.runner_up_count ?? 0);

  return max >= MEGA_LOTTERY_MIN_PLAYERS && stages === 1 && runners > 0;
}

/** Room tier (250–1000): one winning color, random sample of winner_count seats. */
export function isRoomLotteryGame(gameOrPlan) {
  const max = Number(gameOrPlan?.max_players ?? 0);
  const stages = Number(gameOrPlan?.stages ?? 1);
  const runners = Number(gameOrPlan?.runner_up_count ?? 0);
  const winnerCount = Number(gameOrPlan?.winner_count ?? 0);

  return (
    max >= ROOM_LOTTERY_MIN_PLAYERS &&
    max <= ROOM_LOTTERY_MAX_PLAYERS &&
    stages === 1 &&
    runners === 0 &&
    winnerCount > 0 &&
    winnerCount < max / 10
  );
}

export function isSampledWinnerDrawGame(gameOrPlan) {
  return isMegaLotteryGame(gameOrPlan) || isRoomLotteryGame(gameOrPlan);
}

export function getRoomLotteryRulesLine(gameOrPlan) {
  const winners = Number(gameOrPlan?.winner_count ?? 10).toLocaleString();

  return `One spin picks the winning color. Up to ${winners} players on that color are chosen at random to share the winner pool. Being on the winning color does not guarantee a prize.`;
}

export function isQuickSharedWinGame(gameOrPlan) {
  const max = Number(gameOrPlan?.max_players ?? 0);

  return max > 0 && max <= 100 && !isRoomLotteryGame(gameOrPlan);
}

export function getQuickSharedWinRulesLine() {
  return "Everyone on the winning color shares the winner pool equally — great for fast games with friends.";
}

/** shared = quick all-on-color; sampled = 250–5k lottery; mega = 10k+ with runner-ups */
export function getPlanPrizeModel(gameOrPlan) {
  if (isMegaLotteryGame(gameOrPlan)) {
    return "mega";
  }

  if (isRoomLotteryGame(gameOrPlan)) {
    return "sampled";
  }

  if (isQuickSharedWinGame(gameOrPlan)) {
    return "shared";
  }

  return "standard";
}

export function getPlanPrizeModelLabel(modelOrPlan) {
  const model =
    typeof modelOrPlan === "string" ? modelOrPlan : getPlanPrizeModel(modelOrPlan);

  switch (model) {
    case "mega":
      return "Mega draw";
    case "sampled":
      return "Lucky draw";
    case "shared":
      return "Shared win";
    default:
      return null;
  }
}

export function getSampledDrawDisclaimerHeadline(mega = false) {
  return mega
    ? "Important: the draw color is for transparency — your personal prize is chosen at random."
    : "Important: winning the color does not guarantee a prize — only randomly selected seats are paid.";
}

export function shouldShowPrizeModelRulesCallout(game, { duelGame = false } = {}) {
  if (duelGame || !game || game.status === "cancelled") {
    return false;
  }

  const model = getPlanPrizeModel(game);

  if (model === "sampled" || model === "mega") {
    return game.status !== "completed";
  }

  if (model === "shared") {
    return isLobbyOpenStatus(game.status) || game.status === "starting";
  }

  return false;
}

/** 100k+ — de-emphasize draw color in the hero UI. */
export function isLargeMegaDraw(gameOrPlan) {
  return isMegaLotteryGame(gameOrPlan) && Number(gameOrPlan?.max_players ?? 0) >= 100_000;
}

export function getMegaDrawRulesLine(gameOrPlan) {
  const winners = Number(gameOrPlan?.winner_count ?? 100).toLocaleString();
  const runners = Number(gameOrPlan?.runner_up_count ?? 900).toLocaleString();

  return `One spin picks a draw color. ${winners} winners are chosen at random from that color; ${runners} runner-ups from the other colors. Picking that color does not guarantee a prize.`;
}

export function getPlayerStageOneHouseNumber(myPlayer) {
  const choices = myPlayer?.house_choices;
  if (!choices || typeof choices !== "object") {
    return null;
  }

  return choices["1"] ?? choices[1] ?? null;
}

export function playerOnWinningHouse(myPlayer, winningHouse) {
  if (!myPlayer || !winningHouse) {
    return false;
  }

  const picked = getPlayerStageOneHouseNumber(myPlayer);
  if (picked == null) {
    return false;
  }

  return Number(picked) === Number(winningHouse.house_number);
}

export function gameHasDrawResult(game) {
  const rounds = game?.rounds;

  if (!Array.isArray(rounds) || rounds.length === 0) {
    return false;
  }

  return rounds.some(
    (round) =>
      round?.spun_at ||
      round?.game_house_id ||
      round?.house?.id != null ||
      round?.house?.house_number != null,
  );
}

function isTerminalPlayerResult(result) {
  return result === "winner" || result === "runner_up" || result === "eliminated";
}

const PRE_DRAW_FLAUNT_STATUSES = new Set([
  "waiting",
  "lobby_open",
  "countdown",
  "starting",
]);

/** Invite friends to your color — only before any spin / round result. */
export function shouldShowFlauntColor(
  game,
  myPlayerOrSeats,
  { isSpinning = false, resultsRevealed = false } = {},
) {
  const seats = Array.isArray(myPlayerOrSeats)
    ? myPlayerOrSeats
    : myPlayerOrSeats
      ? [myPlayerOrSeats]
      : [];

  const withChoices = seats.filter(
    (p) =>
      p?.house_choices &&
      (p.house_choices["1"] != null || p.house_choices[1] != null),
  );

  if (!game || withChoices.length === 0) {
    return false;
  }

  if (game.status === "completed" || game.status === "cancelled") {
    return false;
  }

  if (isSpinning || resultsRevealed) {
    return false;
  }

  if (gameHasDrawResult(game)) {
    return false;
  }

  if (withChoices.every((p) => isTerminalPlayerResult(p.result))) {
    return false;
  }

  if (PRE_DRAW_FLAUNT_STATUSES.has(game.status)) {
    return true;
  }

  return game.status === "running" && !gameHasDrawResult(game);
}

export function resolveShareWinAmount(game, myPlayer) {
  const payout = Number(myPlayer?.payout_amount) || 0;

  if (payout > 0) {
    return payout;
  }

  if (
    game?.status === "completed" &&
    isDuelGame(game) &&
    myPlayer?.result === "winner"
  ) {
    const pot = Number(game.entry_fee) * 2;

    return Math.round(pot * 0.9 * 100) / 100;
  }

  return 0;
}

/** Share win card after the game — winners / runner-ups only. */
export function shouldShowShareWin(
  game,
  myPlayer,
  { resultsRevealed = false, winningHouse = null } = {},
) {
  if (!game || !myPlayer || game.status === "cancelled") {
    return false;
  }

  const amount = resolveShareWinAmount(game, myPlayer);
  let won = myPlayer.result === "winner" || myPlayer.result === "runner_up";

  if (
    !won &&
    resultsRevealed &&
    isDuelGame(game) &&
    winningHouse &&
    gameHasDrawResult(game)
  ) {
    won = playerOnWinningHouse(myPlayer, winningHouse);
  }

  if (!won) {
    return false;
  }

  if (game.status === "completed") {
    return amount > 0 || myPlayer.result === "winner" || myPlayer.result === "runner_up";
  }

  if (!resultsRevealed) {
    return false;
  }

  return amount > 0 || (isDuelGame(game) && won);
}

/**
 * Personal outcome copy after results (avoids "your color won but you lost" confusion on mega draws).
 *
 * @param {object} game
 * @param {object|null} myPlayer
 * @param {{ winningHouse?: object|null, resultsRevealed?: boolean }} context
 * @returns {{ text: string, className: string } | null}
 */
export function getPersonalResultMessage(game, myPlayer, context = {}) {
  const { winningHouse = null, resultsRevealed = true } = context;

  if (!myPlayer || !resultsRevealed) {
    return null;
  }

  if (game?.status === "cancelled") {
    return {
      text: "Game cancelled — your stake has been refunded.",
      className: "bg-gray-100 text-gray-800 dark:bg-slate-700 dark:text-slate-100",
    };
  }

  const duel = isDuelGame(game);
  const mega = isMegaLotteryGame(game);
  const roomLottery = isRoomLotteryGame(game);
  const sampledDraw = mega || roomLottery;
  const winnerCount = Number(game?.winner_count ?? 0).toLocaleString();
  const runnerCount = Number(game?.runner_up_count ?? 0).toLocaleString();

  if (myPlayer.result === "winner") {
    return {
      text: duel
        ? "You won the 2-Players Game! 90% of the pot is in your wallet."
        : sampledDraw
          ? `You're one of the ${winnerCount} winners this draw. Prize credited to your wallet.`
          : "You won! Prize credited to your wallet.",
      className: "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-100",
    };
  }

  if (myPlayer.result === "runner_up" && Number(game?.runner_up_count) > 0) {
    return {
      text: mega
        ? `You're one of the ${runnerCount} runner-ups this draw. Prize credited to your wallet.`
        : "Runner-up! Prize credited to your wallet.",
      className: "bg-yellow-100 text-yellow-800 dark:bg-yellow-950 dark:text-yellow-100",
    };
  }

  if (myPlayer.result === "eliminated") {
    if (sampledDraw && playerOnWinningHouse(myPlayer, winningHouse)) {
      const colorLabel = mega ? "draw color" : "winning color";

      return {
        text: `Your color was the ${colorLabel}, but only ${winnerCount} players on it are picked at random. You weren't selected this time.`,
        className: "bg-amber-50 text-amber-950 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-100 dark:border-amber-800",
      };
    }

    return {
      text: duel
        ? "Your opponent's color won this 2-Players Game. Better luck next match!"
        : sampledDraw
          ? "Not selected for a prize this draw. Better luck next game!"
          : "Eliminated — better luck next game!",
      className: "bg-gray-100 text-gray-800 dark:bg-slate-700 dark:text-slate-200",
    };
  }

  if (myPlayer.result === "playing") {
    return {
      text: "Still in the game!",
      className: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-100",
    };
  }

  return null;
}

export function getPublicDrawHeadline(game, latestRound) {
  const stage = latestRound?.stage ?? 1;

  if (isMegaLotteryGame(game)) {
    const prizes = (
      Number(game?.winner_count ?? 0) + Number(game?.runner_up_count ?? 0)
    ).toLocaleString();

    return {
      kicker: "Draw complete",
      title: `${prizes} prizes awarded`,
      subtitle: "Check your personal result below. Winners were chosen at random.",
    };
  }

  if (isRoomLotteryGame(game)) {
    const winners = Number(game?.winner_count ?? 0).toLocaleString();

    return {
      kicker: "Draw complete",
      title: `${winners} lucky winners`,
      subtitle: "Random seats on the winning color shared the prize pool.",
    };
  }

  return {
    kicker: `Stage ${stage} winner`,
    title: null,
    subtitle: null,
  };
}

export function getEliminatedResultLabel(game) {
  return isSampledWinnerDrawGame(game) ? "Not selected" : "Eliminated";
}
