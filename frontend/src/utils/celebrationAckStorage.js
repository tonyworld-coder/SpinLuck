const STORAGE_KEY = "spinluck-celebration-seen-v1";
const MAX_IDS = 80;

function readIds() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];

    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function writeIds(ids) {
  try {
    const trimmed = ids.slice(-MAX_IDS);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore quota / private mode
  }
}

export function isCelebrationSeen(gamePlayerId) {
  if (gamePlayerId == null) {
    return false;
  }

  return readIds().includes(String(gamePlayerId));
}

export function markCelebrationSeen(gamePlayerId) {
  if (gamePlayerId == null) {
    return;
  }

  const id = String(gamePlayerId);
  const ids = readIds().filter((entry) => entry !== id);
  ids.push(id);
  writeIds(ids);
}

export function filterUnseenCelebrations(rows) {
  if (!Array.isArray(rows)) {
    return [];
  }

  return rows.filter((row) => row?.id != null && !isCelebrationSeen(row.id));
}
