import { Link } from "react-router-dom";
import { Play, Users } from "lucide-react";
import { formatNaira } from "../utils/gameConstants";
import { canJoinGame, getCountdownRemaining, isCountdownUrgent } from "../utils/gameHelpers";
import { useCountdownBeeps } from "../hooks/useCountdownBeeps";
import CountdownDisplay from "./CountdownDisplay";

export default function LiveGamesPanel({ games = [], nowTick }) {
  const hasLive = games.length > 0;

  void nowTick;

  const beepGame =
    games
      .filter((g) => g.status === "countdown")
      .sort((a, b) => getCountdownRemaining(a) - getCountdownRemaining(b))[0] ??
    null;

  useCountdownBeeps(!!beepGame, () =>
    beepGame ? getCountdownRemaining(beepGame) : 999,
  );

  return (
    <div className="bg-white rounded-2xl shadow-md p-6 mb-8 border border-gray-100">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
        <div>
          <h2 className="text-lg font-semibold">Live games</h2>
          <p className="text-sm text-gray-500 mt-1">
            {hasLive
              ? "Join before time runs out or watch the spin live."
              : "No games starting right now — check the lobby for new rounds."}
          </p>
        </div>
        <Link
          to="/game-lobby"
          className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700"
        >
          Game Lobby
        </Link>
      </div>

      {!hasLive ? (
        <Link
          to="/game-lobby"
          className="block text-center py-8 rounded-xl border-2 border-dashed border-gray-200 text-gray-500 hover:border-indigo-300 hover:text-indigo-600 transition"
        >
          Browse open games →
        </Link>
      ) : (
        <div className="grid gap-4">
          {games.map((game) => {
            const countdown =
              game.status === "countdown" ? getCountdownRemaining(game) : null;
            const canJoin = canJoinGame(game);
            void nowTick;

            return (
              <div
                key={game.id}
                className={`rounded-xl border p-4 ${
                  game.joined
                    ? "border-indigo-200 bg-indigo-50/50"
                    : "border-gray-100 bg-gray-50/50"
                }`}
              >
                <div className="flex flex-wrap justify-between gap-3 mb-3">
                  <div>
                    <p className="font-semibold">{game.title}</p>
                    <p className="text-sm text-gray-500 flex items-center gap-1 mt-0.5">
                      <Users size={14} />
                      {Number(game.players_joined ?? 0)} / {Number(game.max_players ?? 0)}{" "}
                      players · {formatNaira(game.entry_fee)}
                    </p>
                  </div>
                  <span
                    className={`self-start px-3 py-1 rounded-full text-xs font-medium capitalize ${
                      game.status === "countdown"
                        ? isCountdownUrgent(countdown)
                          ? "bg-red-100 text-red-800 animate-pulse"
                          : "bg-yellow-100 text-yellow-800"
                        : "bg-blue-100 text-blue-800"
                    }`}
                  >
                    {game.status === "countdown" ? "Starting soon" : "Spinning"}
                  </span>
                </div>

                {game.status === "countdown" && (
                  <div className="mb-3">
                    <CountdownDisplay
                      seconds={countdown}
                      size="medium"
                      className="text-left"
                    />
                  </div>
                )}

                {game.status === "running" && (
                  <p className="text-sm text-blue-700 mb-3 flex items-center gap-2">
                    <Play size={16} />
                    Game in progress — watch the spinner now
                  </p>
                )}

                {game.joined && (
                  <p className="text-sm text-indigo-700 font-medium mb-3">
                    You&apos;re in this game
                  </p>
                )}

                <div className="flex flex-wrap gap-2">
                  {canJoin && (
                    <Link
                      to="/game-lobby"
                      className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm hover:bg-indigo-700"
                    >
                      Join game
                    </Link>
                  )}
                  <Link
                    to={`/games/${game.id}`}
                    className="px-4 py-2 rounded-lg border border-gray-300 text-sm hover:bg-white"
                  >
                    {game.status === "running" || game.joined
                      ? "Watch spinner"
                      : "View game"}
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
