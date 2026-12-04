import { duelColorSlotNumber, mapApiDuelColors } from "./gameConstants";
import { getCachedDuelLobbyColors } from "./duelLobbyColorCache";
import {
  getDuelPickerHouseOrder,
  getDuelSpinnerSliceHouseOrder,
  getGameHouseSlots,
  getWheelHousesForStage,
  isDuelGame,
} from "./gameHelpers";

const DUEL_FALLBACK_GRAY_HEX = new Set(["#94a3b8", "#64748b"]);

function isPlaceholderDuelSlot(slot) {
  if (!slot?.color) {
    return true;
  }

  const color = String(slot.color).trim().toLowerCase();

  if (DUEL_FALLBACK_GRAY_HEX.has(color)) {
    return true;
  }

  const name = String(slot.house_name ?? slot.name ?? "").toLowerCase();

  return name === "side 1" || name === "side 2";
}

function duelSlotsMissingRealColors(slots) {
  if (!Array.isArray(slots) || slots.length < 2) {
    return true;
  }

  return slots.some((slot) => isPlaceholderDuelSlot(slot));
}

export function duelColorsFromWaitingRow(row) {
  if (!row?.duel_colors?.length) {
    return null;
  }

  return mapApiDuelColors(row.duel_colors);
}

export function duelColorsFromGamePayload(game) {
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

/** Ensure stage-1 house slots exist on a game payload (match API may expose duel_colors separately). */
export function mergeDuelColorsIntoGame(game, duelColors) {
  if (!game) {
    return game;
  }

  let colors = duelColors;

  if ((!Array.isArray(colors) || colors.length < 2) && game.duel_colors?.length >= 2) {
    colors = game.duel_colors;
  }

  if ((!Array.isArray(colors) || colors.length < 2) && game.id != null) {
    const cached = getCachedDuelLobbyColors(game.id);

    if (cached?.length >= 2) {
      colors = cached;
    }
  }

  const existing = getGameHouseSlots(game);

  if (existing.length >= 2 && !duelSlotsMissingRealColors(existing)) {
    if (game.house_slots) {
      return game;
    }

    return { ...game, house_slots: existing };
  }

  if (!Array.isArray(colors) || colors.length < 2) {
    return game;
  }

  const house_slots = colors.map((entry) => {
    const house_number = duelColorSlotNumber(entry);
    const prev = existing.find(
      (slot) => Number(slot.house_number) === Number(house_number),
    );

    return {
      stage: 1,
      house_number,
      house_name: entry.name,
      color: entry.color,
      current_players: Number(prev?.current_players ?? 0),
      max_players: Number(prev?.max_players) > 0 ? prev.max_players : 1,
      status: prev?.status ?? "open",
    };
  });

  return { ...game, house_slots, houseSlots: house_slots };
}

/** Apply duel_colors / cache so creator and joiner UIs match the spinner. */
export function hydrateDuelGameColors(game) {
  if (!game || !isDuelGame(game)) {
    return game;
  }

  return mergeDuelColorsIntoGame(game, null);
}

function duelGameShell(id) {
  return {
    id: id ?? 0,
    is_duel: true,
    max_players: 2,
    stages: 1,
  };
}

/**
 * Same house order + colors as the live spinner and in-game duel picker.
 * Pass a waiting summary ({ id, duel_colors }), a game object, or { id, duel_colors }.
 */
export function getDuelPickerDisplayHouses(source) {
  let game = null;

  // Live duel game — keep API occupancy (status / current_players) for join picker.
  if (source && isDuelGame(source) && getGameHouseSlots(source).length >= 2) {
    game = hydrateDuelGameColors(source);
  } else if (source?.duel_colors?.length >= 2) {
    game = mergeDuelColorsIntoGame(
      duelGameShell(source.id),
      source.duel_colors,
    );
  } else if (source && getGameHouseSlots(source).length >= 2) {
    game = hydrateDuelGameColors({
      ...duelGameShell(source.id),
      house_slots: getGameHouseSlots(source),
    });
  } else if (source?.id != null) {
    const cached = getCachedDuelLobbyColors(source.id);

    if (cached?.length >= 2) {
      game = mergeDuelColorsIntoGame(duelGameShell(source.id), cached);
    }
  }

  if (!game) {
    return getDuelCreatePlaceholderHouses();
  }

  const wheel = getWheelHousesForStage(game, 1);
  const ordered = getDuelPickerHouseOrder(wheel, game.id);

  return ordered.map((house) => ({
    ...house,
    slot: Number(house.house_number) || 1,
    number: Number(house.house_number) || 1,
  }));
}

/** Hydrated duel houses in slot order — use for spinner, join picker, and lobby chips. */
export function getDuelSpinnerDisplayHouses(game) {
  if (!game || !isDuelGame(game)) {
    return [];
  }

  const hydrated = hydrateDuelGameColors(game);
  const wheel = getWheelHousesForStage(hydrated, 1);

  return getDuelSpinnerSliceHouseOrder(wheel, hydrated.id);
}

/** Slot pickers before a lobby exists — no fake color swatches (real pair comes from the server on Play). */
export function getDuelCreatePlaceholderHouses() {
  return [
    {
      slot: 1,
      house_number: 1,
      name: "Side 1",
      placeholder: true,
    },
    {
      slot: 2,
      house_number: 2,
      name: "Side 2",
      placeholder: true,
    },
  ];
}
