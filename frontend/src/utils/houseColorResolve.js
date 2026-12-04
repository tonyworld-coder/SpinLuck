import { getHouseColorByNumber } from "./gameConstants";
import {
  getDuelSpinnerDisplayHouses,
  hydrateDuelGameColors,
  mergeDuelColorsIntoGame,
} from "./duelDisplayColors";
import { getCachedDuelLobbyColors } from "./duelLobbyColorCache";
import { getGameHouseSlots, isDuelGame } from "./gameHelpers";

/** Houses for stage 1 — prefers hydrated slots over stale duel_colors on the payload. */
export function listHousesFromGame(game) {
  if (!game) {
    return [];
  }

  const hydrated = isDuelGame(game) ? hydrateDuelGameColors(game) : game;

  return getGameHouseSlots(hydrated).filter((h) => Number(h.stage ?? 1) === 1);
}

/** Minimal game shell for resolving colors from notification meta + session cache. */
export function duelGameShellForResolve(gameId, { isDuel = true } = {}) {
  if (gameId == null) {
    return null;
  }

  const base = {
    id: gameId,
    is_duel: isDuel,
    duel_game: isDuel,
    max_players: 2,
    stages: 1,
  };

  const cached = getCachedDuelLobbyColors(gameId);

  if (cached?.length >= 2) {
    return mergeDuelColorsIntoGame(base, cached);
  }

  return base;
}

/** Resolve stake color for mega lobbies and 2-Players duel slots (matches GameView spinner). */
export function resolveHouseFromGame(game, houseNumber) {
  if (houseNumber == null || houseNumber === "") {
    return null;
  }

  const n = Number(houseNumber);

  if (!Number.isFinite(n)) {
    return null;
  }

  const duel = isDuelGame(game);

  if (duel) {
    const houses = getDuelSpinnerDisplayHouses(game);
    const slot =
      houses.find((h) => Number(h.house_number ?? h.number) === n) ?? null;

    return getHouseColorByNumber(n, { duel: true, house: slot });
  }

  const houses = listHousesFromGame(game);
  const slot =
    houses.find((h) => Number(h.house_number ?? h.number) === n) ?? null;

  return getHouseColorByNumber(n, { duel: false, house: slot });
}
