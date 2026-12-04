/** Stage-1 house number from a game_player row. */
export function stageOneHouseFromPlayer(player) {
  const choices = player?.house_choices;

  if (!choices || typeof choices !== "object") {
    return null;
  }

  const n = choices["1"] ?? choices[1];

  return n != null ? Number(n) : null;
}

/** Unique stage-1 house numbers across all seats for the current user. */
export function stageOneHousesFromPlayers(players = []) {
  const out = [];

  players.forEach((p) => {
    const n = stageOneHouseFromPlayer(p);

    if (n && !out.includes(n)) {
      out.push(n);
    }
  });

  return out;
}
