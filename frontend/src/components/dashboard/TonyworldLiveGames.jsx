import { Link } from "react-router-dom";
import { Play, Users } from "lucide-react";
import { formatNaira, isAdmin } from "../../utils/gameConstants";
import {
  canJoinGame,
  getCountdownRemaining,
  isCountdownUrgent,
} from "../../utils/gameHelpers";
import { useCountdownBeeps } from "../../hooks/useCountdownBeeps";
import CountdownDisplay from "../CountdownDisplay";

export default function TonyworldLiveGames({
  games = [],
  nowTick,
  allowJoin = true,
  /** When true, never show Join (admin dashboard — does not rely on localStorage). */
  adminLiveSection = false,
}) {
  void nowTick;
  const list = games.slice(0, 6);
  const showJoinActions = allowJoin && !adminLiveSection && !isAdmin();

  const beepGame =
    list
      .filter((g) => g.status === "countdown")
      .sort((a, b) => getCountdownRemaining(a) - getCountdownRemaining(b))[0] ?? null;

  useCountdownBeeps(!!beepGame, () =>
    beepGame ? getCountdownRemaining(beepGame) : 999,
  );

  return (
    <section className="tonyworld-section-card" id="live-games">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-bold text-gray-900 dark:text-white">Live now</h2>
        <Link to="/game-lobby" className="text-xs font-semibold text-violet-600">
          Game lobby
        </Link>
      </div>

      {list.length === 0 ? (
        <Link
          to="/game-lobby"
          className="block text-center py-10 rounded-xl border-2 border-dashed border-violet-200 text-violet-600 text-sm font-medium"
        >
          {showJoinActions
            ? "No live rounds — browse open lobbies →"
            : "No live rounds — open game lobby →"}
        </Link>
      ) : (
        <div className="tonyworld-live-scroll">
          {list.map((game) => {
            const countdown =
              game.status === "countdown" ? getCountdownRemaining(game) : null;
            const canJoin = canJoinGame(game);

            return (
              <div
                key={game.id}
                className="tonyworld-live-card rounded-2xl border border-gray-100 bg-gray-50/80 p-4"
              >
                <p className="font-semibold text-sm line-clamp-2">
                  {game.is_duel ? "2P · " : ""}
                  {game.title}
                </p>
                <p className="text-xs text-gray-500 flex items-center gap-1 mt-1">
                  <Users size={12} />
                  {Number(game.players_joined ?? 0)}/{Number(game.max_players ?? 0)} ·{" "}
                  {formatNaira(game.entry_fee)}
                </p>
                {game.status === "countdown" && (
                  <div className="mt-2">
                    <CountdownDisplay seconds={countdown} size="medium" className="text-left" />
                  </div>
                )}
                {game.status === "running" && (
                  <p className="text-xs text-blue-700 mt-2 flex items-center gap-1">
                    <Play size={12} /> In progress
                  </p>
                )}
                <div className="flex gap-2 mt-3">
                  {showJoinActions && canJoin && (
                    <Link
                      to={`/games/${game.id}?join=1`}
                      className="text-xs font-semibold rounded-lg bg-violet-600 text-white px-3 py-2"
                    >
                      Join
                    </Link>
                  )}
                  <Link
                    to={`/games/${game.id}`}
                    className="text-xs font-semibold rounded-lg border border-gray-200 px-3 py-2"
                  >
                    View
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
