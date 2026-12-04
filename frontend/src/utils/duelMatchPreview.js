import { waitingRowFromCache } from "./duelLobbyColorCache";

function rowsForStake(summaries, stake) {
  return summaries.filter(
    (row) =>
      Number(row.entry_fee) === Number(stake) && row.duel_colors?.length >= 2,
  );
}

/** Oldest waiting lobby first — matches DuelMatchService::findJoinableLobby order. */
function sortWaitingRows(rows) {
  return [...rows].sort((a, b) => {
    const ta = a.created_at ? new Date(a.created_at).getTime() : 0;
    const tb = b.created_at ? new Date(b.created_at).getTime() : 0;

    if (ta !== tb) {
      return ta - tb;
    }

    return Number(a.id) - Number(b.id);
  });
}

export function resolveJoinLobbyForHouse(rows, houseNumber) {
  const sorted = sortWaitingRows(rows);

  for (const row of sorted) {
    const taken = (row.taken_colors ?? []).map((c) => Number(c.house_number));

    if (!taken.includes(Number(houseNumber))) {
      return row;
    }
  }

  return null;
}

/**
 * Which waiting lobby's colors to show on the stake page (never mix another game's pair).
 */
export function pickPreviewLobbyForStake(
  summaries,
  stake,
  selectedHouseNumber,
  myWaitingGameId,
) {
  const rows = rowsForStake(summaries, stake);

  if (rows.length === 0) {
    if (myWaitingGameId != null) {
      return waitingRowFromCache(myWaitingGameId, stake);
    }

    return null;
  }

  if (myWaitingGameId != null) {
    const mine = rows.find((row) => Number(row.id) === Number(myWaitingGameId));

    if (mine) {
      return mine;
    }
  }

  if (selectedHouseNumber != null) {
    const joinTarget = resolveJoinLobbyForHouse(rows, selectedHouseNumber);

    if (joinTarget) {
      return joinTarget;
    }
  }

  if (rows.length === 1) {
    return rows[0];
  }

  const waitingForOpponent = sortWaitingRows(rows).filter(
    (row) => (row.taken_colors?.length ?? 0) === 1,
  );

  if (waitingForOpponent.length === 1) {
    return waitingForOpponent[0];
  }

  return null;
}
