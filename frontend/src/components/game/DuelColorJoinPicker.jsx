import { LoaderCircle } from "lucide-react";
import { formatNaira } from "../../utils/gameConstants";
import "../../pages/twoManSpin.css";
import { getDuelPickerDisplayHouses } from "../../utils/duelDisplayColors";
import { isHouseSlotJoinable } from "../../utils/gameHelpers";

export default function DuelColorJoinPicker({
  game,
  selectedHouse,
  onSelectHouse,
  onConfirm,
  joining,
  error,
  confirmLabel,
}) {
  const houses = getDuelPickerDisplayHouses(game);
  const stake = formatNaira(game.entry_fee);

  return (
    <div className="mt-3 rounded-xl border border-indigo-200 bg-white dark:bg-slate-900/40 dark:border-indigo-800 px-4 py-4">
      <p className="text-sm font-semibold text-gray-900 dark:text-white mb-1">Pick your color</p>
      <p className="text-xs font-medium text-indigo-800 dark:text-indigo-200 bg-indigo-50 dark:bg-indigo-950/50 rounded-lg px-3 py-2 mb-3">
        Stake: {stake} — fixed for this game (cannot change)
      </p>
      <p className="text-xs text-gray-500 dark:text-slate-400 mb-3">
        One side is already chosen — pick the open color to join.
      </p>

      <div className="grid grid-cols-2 gap-3 max-w-md">
        {houses.map((slot) => {
          const open = isHouseSlotJoinable(slot);
          const houseNum = Number(slot.house_number);
          const picked =
            selectedHouse != null && Number(selectedHouse) === houseNum;

          return (
            <button
              key={slot.id ?? slot.house_number}
              type="button"
              disabled={!open || joining}
              aria-pressed={picked}
              data-selected={picked ? "true" : "false"}
              data-taken={!open ? "true" : "false"}
              onClick={() => onSelectHouse(houseNum)}
              className={`duel-color-btn rounded-xl px-3 py-4 text-center transition relative ${
                !open ? "border-amber-300 bg-amber-50/90 dark:bg-amber-950/40 dark:border-amber-700" : ""
              }`}
            >
              {!open && (
                <span className="absolute top-2 right-2 text-[10px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/80 px-2 py-0.5 rounded-full">
                  Taken
                </span>
              )}
              <span
                className={`inline-block w-10 h-10 rounded-full border-2 mb-2 ${
                  !open ? "border-amber-400/80" : "border-black/10"
                }`}
                style={{ backgroundColor: slot.color }}
              />
              <span className="block font-bold text-gray-900 dark:text-white">{slot.house_name}</span>
            </button>
          );
        })}
      </div>

      {error && (
        <p className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>
      )}

      <button
        type="button"
        disabled={selectedHouse == null || joining}
        onClick={onConfirm}
        className="mt-4 w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 text-white px-6 py-3 font-semibold disabled:opacity-50"
      >
        {joining && <LoaderCircle className="animate-spin" size={18} />}
        {confirmLabel ?? `Join · ${stake}`}
      </button>
    </div>
  );
}
