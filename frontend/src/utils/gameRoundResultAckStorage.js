const STORAGE_KEY = "spinluck-game-round-result-ack-v1";
const MAX_KEYS = 120;

function readKeys() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];

    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function writeKeys(keys) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(keys.slice(-MAX_KEYS)));
  } catch {
    // ignore quota / private mode
  }
}

function baseKey(gameId, roundId, gamePlayerId) {
  if (gameId == null || roundId == null || gamePlayerId == null) {
    return null;
  }

  return `${gameId}:${roundId}:${gamePlayerId}`;
}

/** @deprecated use banner/modal helpers — kept for sync from celebrationSeen */
export function buildGameRoundResultAckKey(gameId, roundId, gamePlayerId) {
  return baseKey(gameId, roundId, gamePlayerId);
}

export function isGameRoundBannerAcknowledged(gameId, roundId, gamePlayerId) {
  const key = baseKey(gameId, roundId, gamePlayerId);

  if (!key) {
    return false;
  }

  return readKeys().includes(`${key}:banner`);
}

export function markGameRoundBannerAcknowledged(gameId, roundId, gamePlayerId) {
  const key = baseKey(gameId, roundId, gamePlayerId);

  if (!key) {
    return;
  }

  const keys = readKeys().filter((entry) => entry !== `${key}:banner`);
  keys.push(`${key}:banner`);
  writeKeys(keys);
}

export function isGameRoundModalAcknowledged(gameId, roundId, gamePlayerId) {
  const key = baseKey(gameId, roundId, gamePlayerId);

  if (!key) {
    return false;
  }

  return readKeys().includes(`${key}:modal`);
}

export function markGameRoundModalAcknowledged(gameId, roundId, gamePlayerId) {
  const key = baseKey(gameId, roundId, gamePlayerId);

  if (!key) {
    return;
  }

  const keys = readKeys().filter((entry) => entry !== `${key}:modal`);
  keys.push(`${key}:modal`);
  writeKeys(keys);
}

export function isGameRoundResultAcknowledged(gameId, roundId, gamePlayerId) {
  return (
    isGameRoundBannerAcknowledged(gameId, roundId, gamePlayerId) ||
    isGameRoundModalAcknowledged(gameId, roundId, gamePlayerId)
  );
}

export function markGameRoundResultAcknowledged(gameId, roundId, gamePlayerId) {
  markGameRoundModalAcknowledged(gameId, roundId, gamePlayerId);
}
