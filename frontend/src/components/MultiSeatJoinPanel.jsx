import { LoaderCircle } from "lucide-react";
import { formatHouseLabel, formatNaira, HOUSE_COLORS } from "../utils/gameConstants";
import { getStageOneHouses, isHouseSlotJoinable } from "../utils/gameHelpers";
import ColorPathPicker from "./ColorPathPicker";

/**
 * Admin lobbies (10+ players): pick up to 2 colors; each tap stakes one full entry.
 */
export default function MultiSeatJoinPanel({
  game,
  multiSeat,
  myPlayers = [],
  stages,
  pathChoices,
  onPathChoicesChange,
  onStakeStageOneHouse,
  onStakePath,
  joining = false,
  error = "",
  pathMode = false,
}) {
  const held = new Set(
    (multiSeat?.stage1_houses ?? []).map((n) => Number(n)),
  );
  myPlayers.forEach((p) => {
    const n = p.house_choices?.["1"] ?? p.house_choices?.[1];
    if (n) held.add(Number(n));
  });

  const seatsUsed = multiSeat?.count ?? myPlayers.length ?? 0;
  const maxSeats = multiSeat?.max ?? 2;
  const canAdd = seatsUsed < maxSeats;
  const houses = getStageOneHouses(game);
  const houseCount = Number(game?.houses) || HOUSE_COLORS.length;
  const joinPalette = HOUSE_COLORS.slice(0, houseCount);
  const fee = Number(game.entry_fee) || 0;

  if (pathMode) {
    return (
      <div className="space-y-3">
        <p className="text-xs text-gray-600 dark:text-slate-300">
          Seat {seatsUsed + 1} of {maxSeats} — pick your path, then stake{" "}
          {formatNaira(fee)}.
        </p>
        <ColorPathPicker stages={stages} choices={pathChoices} onChange={onPathChoicesChange} />
        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        <button
          type="button"
          disabled={joining}
          onClick={onStakePath}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 text-white px-6 py-3 font-semibold disabled:opacity-50"
        >
          {joining && <LoaderCircle className="animate-spin" size={18} />}
          Stake {formatNaira(fee)} on this path
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-xs font-medium text-indigo-900 dark:text-indigo-100 bg-indigo-50 dark:bg-indigo-950/50 rounded-lg px-3 py-2">
        Tap a color to stake {formatNaira(fee)} per seat (max {maxSeats}). Extra seat, not double
        payout — each seat wins only if that color wins.
      </p>
      {seatsUsed > 0 && (
        <p className="text-xs text-gray-600 dark:text-slate-400">
          Your seats:{" "}
          {[...held]
            .map((n) => formatHouseLabel(n))
            .join(" · ")}{" "}
          ({seatsUsed}/{maxSeats})
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        {joinPalette.map((house) => {
          const slot = houses.find((h) => Number(h.house_number) === house.number);
          const mine = held.has(house.number);
          const slotOpen = slot && isHouseSlotJoinable(slot);
          const full = slot && !slotOpen && !mine;
          const joinable = canAdd && !joining && slotOpen && !mine;
          const maxSeatsBlock = !canAdd && slotOpen && !mine;
          const disabled = mine || joining || full || maxSeatsBlock || !slotOpen;

          return (
            <button
              key={house.number}
              type="button"
              title={
                full
                  ? `${formatHouseLabel(house.number)} — full`
                  : formatHouseLabel(house.number)
              }
              disabled={disabled}
              onClick={() => joinable && onStakeStageOneHouse(house.number)}
              className={`flex flex-col items-center gap-1 min-w-[3.5rem] ${
                mine || full
                  ? "cursor-default"
                  : maxSeatsBlock
                    ? "opacity-75 cursor-not-allowed"
                    : disabled
                      ? "opacity-40 cursor-not-allowed"
                      : "opacity-100 hover:opacity-100"
              }`}
            >
              <span
                className={`relative w-11 h-11 rounded-full border-2 ${
                  mine
                    ? "ring-2 ring-offset-2 ring-emerald-500 scale-105"
                    : full
                      ? "ring-2 ring-offset-1 ring-red-600/90"
                      : "border-white shadow"
                }`}
                style={{ backgroundColor: house.color }}
              >
                <span
                  className={`absolute inset-0 flex items-center justify-center text-[10px] font-bold ${
                    full
                      ? "text-white drop-shadow-[0_1px_1px_rgba(127,29,29,0.9)]"
                      : house.number === 4
                        ? "text-gray-900"
                        : "text-white"
                  }`}
                >
                  {mine ? "✓" : full ? "✕" : house.abbrev}
                </span>
              </span>
              <span className="text-[10px] text-gray-600 dark:text-slate-400">{house.name}</span>
              {slot && (
                <span className="text-[9px] text-gray-400">
                  {slot.current_players}/{slot.max_players}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {!canAdd && (
        <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          You&apos;re staked on the maximum {maxSeats} colors for this game.
        </p>
      )}
      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}
