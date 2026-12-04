import {
  DUEL_RANDOM_PALETTE,
  getHouseColorByNumber,
  mapApiDuelColors,
} from "./gameConstants";
import { getCachedDuelLobbyColors } from "./duelLobbyColorCache";
import {
  isDuelGame,
  isMegaLotteryGame,
  playerOnWinningHouse,
} from "./gameHelpers";

/** Build a minimal game object from celebration API payload. */
function gameFromCelebration(celebration) {
  return {
    max_players: celebration.max_players,
    stages: celebration.stages,
    winner_count: celebration.winner_count,
    runner_up_count: celebration.runner_up_count,
    is_duel: celebration.is_duel,
  };
}

function winningHouseFromCelebration(celebration) {
  const num = celebration.draw_winning_house_number;
  if (num == null) {
    return null;
  }

  return { house_number: num };
}

/**
 * Copy for login acknowledgement modals (win / runner-up / eliminated).
 */
export function getLoginAcknowledgementCopy(celebration) {
  const game = gameFromCelebration(celebration);
  const duel = isDuelGame(game) || celebration.is_duel;
  const mega = isMegaLotteryGame(game);
  const winnerCount = Number(celebration.winner_count ?? 0).toLocaleString();
  const runnerCount = Number(celebration.runner_up_count ?? 0).toLocaleString();
  const title = celebration.game_title ?? "this game";

  if (celebration.result === "winner") {
    return {
      headline: "Congratulations!",
      body: duel
        ? `You won the 2-Players Game! 90% of the pot is in your SpinLuck wallet.`
        : mega
          ? `You're one of the ${winnerCount} winners on ${title}. Your prize is in your SpinLuck wallet.`
          : `You won ${title}! Your prize is in your SpinLuck wallet.`,
    };
  }

  if (celebration.result === "runner_up") {
    return {
      headline: "Congratulations!",
      body: mega
        ? `You're one of the ${runnerCount} runner-ups on ${title}. Your prize is in your SpinLuck wallet.`
        : `Runner-up on ${title}! Your prize is in your SpinLuck wallet.`,
    };
  }

  const myPlayer = {
    house_choices: celebration.house_choices,
    result: "eliminated",
  };
  const winningHouse = winningHouseFromCelebration(celebration);

  if (mega && playerOnWinningHouse(myPlayer, winningHouse)) {
    return {
      headline: "Thanks for playing",
      body: `Your color was the draw color on ${title}, but only ${winnerCount} players on it are picked at random. You weren't selected this time — better luck on the next draw!`,
    };
  }

  return {
    headline: "Thanks for playing",
    body: duel
      ? "Your opponent's color won this 2-Players Game. Better luck on the next match!"
      : mega
        ? `You weren't selected for a prize on ${title} this time. Better luck on the next draw!`
        : `You were eliminated from ${title}. Better luck next game!`,
  };
}

function stageOneChoice(houseChoices) {
  if (!houseChoices || typeof houseChoices !== "object") {
    return null;
  }

  return houseChoices["1"] ?? houseChoices[1] ?? null;
}

function paletteEntryForColorName(name) {
  if (!name) {
    return null;
  }

  const needle = String(name).trim().toLowerCase();

  return (
    DUEL_RANDOM_PALETTE.find((entry) => entry.name.toLowerCase() === needle) ??
    null
  );
}

function duelVisualFromRow(houseNumber, row) {
  if (!row) {
    return null;
  }

  const num = Number(houseNumber ?? row.house_number ?? row.number) || 1;
  const name = row.name ?? row.house_name;
  let color = row.color;

  if (!color && name) {
    color = paletteEntryForColorName(name)?.color ?? null;
  }

  if (!color && !name) {
    return null;
  }

  return getHouseColorByNumber(num, {
    duel: true,
    house: {
      house_number: num,
      house_name: name,
      color,
      abbrev: row.abbrev,
    },
  });
}

function resolveCelebrationDuelColors(celebration) {
  if (Array.isArray(celebration?.duel_colors) && celebration.duel_colors.length >= 2) {
    return celebration.duel_colors;
  }

  if (celebration?.game_id != null) {
    const cached = getCachedDuelLobbyColors(celebration.game_id);

    if (cached?.length >= 2) {
      return mapApiDuelColors(cached) ?? cached;
    }
  }

  return null;
}

/** Winning / share swatch for celebration + share card (duel uses draw color + real pair). */
export function getCelebrationShareHouseVisual(celebration) {
  if (!celebration) {
    return null;
  }

  const duel = Boolean(celebration.is_duel);
  const drawNum = celebration.draw_winning_house_number;
  const duelColors = resolveCelebrationDuelColors(celebration);

  if (duel && celebration.winning_duel_color) {
    const fromApi = duelVisualFromRow(
      celebration.winning_duel_color.house_number,
      celebration.winning_duel_color,
    );

    if (fromApi?.color) {
      return fromApi;
    }
  }

  if (drawNum != null && Array.isArray(duelColors) && duelColors.length >= 2) {
    const row = duelColors.find(
      (entry) => Number(entry.house_number ?? entry.number) === Number(drawNum),
    );
    const visual = duelVisualFromRow(drawNum, row);

    if (visual?.color) {
      return visual;
    }
  }

  if (drawNum != null && !duel) {
    return getHouseColorByNumber(drawNum, { duel: false });
  }

  const pick = stageOneChoice(celebration.house_choices);

  if (pick == null) {
    return null;
  }

  if (duel && Array.isArray(duelColors)) {
    const row = duelColors.find(
      (entry) => Number(entry.house_number ?? entry.number) === Number(pick),
    );
    const visual = duelVisualFromRow(pick, row);

    if (visual?.color) {
      return visual;
    }
  }

  return getHouseColorByNumber(pick, { duel });
}
