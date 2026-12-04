import { useMemo } from "react";
import { formatHouseLabel, getHouseColorByNumber } from "../utils/gameConstants";
import {
  duelGameShellForResolve,
  resolveHouseFromGame,
} from "../utils/houseColorResolve";
import { getGameHouseSlots, isDuelGame } from "../utils/gameHelpers";

export default function HousePathChips({
  houseChoices,
  houseStages = null,
  housePathLabel = "",
  gameId = null,
  game = null,
  size = "sm",
  className = "",
}) {
  const duel = isDuelGame(game);

  const gameForResolve = useMemo(() => {
    if (game) {
      if (isDuelGame(game) && game.id != null && getGameHouseSlots(game).length < 2) {
        return duelGameShellForResolve(game.id) ?? game;
      }

      return game;
    }

    if (gameId != null && duel) {
      return duelGameShellForResolve(gameId);
    }

    return null;
  }, [game, gameId, duel]);

  const stages = useMemo(() => {
    if (
      duel &&
      gameForResolve &&
      getGameHouseSlots(gameForResolve).length >= 2 &&
      houseChoices &&
      typeof houseChoices === "object"
    ) {
      const entries = Object.entries(houseChoices).sort(
        ([a], [b]) => Number(a) - Number(b),
      );

      if (entries.length === 0) {
        return null;
      }

      return entries.map(([stage, num]) => {
        const houseNumber = Number(num);
        const resolved = resolveHouseFromGame(gameForResolve, houseNumber);

        return {
          stage: Number(stage),
          house_number: houseNumber,
          name: resolved?.name ?? formatHouseLabel(houseNumber, "name"),
          color: resolved?.color ?? "#94a3b8",
        };
      });
    }

    if (Array.isArray(houseStages) && houseStages.length > 0) {
      return houseStages;
    }

    return null;
  }, [duel, gameForResolve, houseChoices, houseStages]);

  if (!stages && (!houseChoices || typeof houseChoices !== "object")) {
    return housePathLabel ? (
      <p className={`text-xs text-indigo-700 ${className}`}>{housePathLabel}</p>
    ) : null;
  }

  const entries = stages
    ? stages.map((row) => [String(row.stage), row])
    : Object.entries(houseChoices).sort(([a], [b]) => Number(a) - Number(b));

  if (entries.length === 0) {
    return null;
  }

  const dotSize = size === "md" ? "w-5 h-5" : "w-4 h-4";
  const multiStage = entries.length > 1;

  return (
    <div className={`space-y-1 ${className}`}>
      <div className="flex items-center gap-1.5 flex-wrap">
        {entries.map(([stage, value], idx) => {
          const house = stages
            ? {
                name: value.name,
                color: value.color,
                number: value.house_number,
              }
            : (gameForResolve
                ? resolveHouseFromGame(gameForResolve, Number(value))
                : null) ?? getHouseColorByNumber(Number(value), { duel });

          return (
            <span key={`${stage}-${house.number}`} className="inline-flex items-center gap-1">
              {idx > 0 && <span className="text-gray-400 text-xs">→</span>}
              {multiStage && (
                <span className="text-[10px] text-gray-500 font-medium">S{stage}</span>
              )}
              <span
                className={`${dotSize} rounded-full border border-white shadow-sm shrink-0`}
                style={{ backgroundColor: house.color }}
                title={formatHouseLabel(house.number)}
              />
              <span className="text-[11px] text-gray-700 font-medium">{house.name}</span>
            </span>
          );
        })}
      </div>
      {housePathLabel && (
        <p className="text-[11px] text-gray-500">{housePathLabel}</p>
      )}
    </div>
  );
}
