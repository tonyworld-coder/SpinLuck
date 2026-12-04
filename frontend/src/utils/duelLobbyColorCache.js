const STORAGE_KEY = "spinluck-duel-lobby-colors-v1";
const MAX_GAMES = 40;

function readMap() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};

    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeMap(map) {
  try {
    const entries = Object.entries(map);
    const trimmed = Object.fromEntries(entries.slice(-MAX_GAMES));
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore
  }
}

export function cacheDuelLobbyColors(gameId, duelColors) {
  if (gameId == null || !Array.isArray(duelColors) || duelColors.length < 2) {
    return;
  }

  const id = String(gameId);
  const map = readMap();
  map[id] = duelColors;
  writeMap(map);
}

export function getCachedDuelLobbyColors(gameId) {
  if (gameId == null) {
    return null;
  }

  const colors = readMap()[String(gameId)];

  return Array.isArray(colors) && colors.length >= 2 ? colors : null;
}

export function waitingRowFromCache(gameId, entryFee) {
  const duel_colors = getCachedDuelLobbyColors(gameId);

  if (!duel_colors) {
    return null;
  }

  return {
    id: gameId,
    entry_fee: entryFee,
    duel_colors,
    taken_colors: [],
  };
}
