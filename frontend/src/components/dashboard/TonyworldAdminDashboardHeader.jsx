import { Link } from "react-router-dom";
import { LayoutGrid, Megaphone, RefreshCw, Shield, Users, Wallet } from "lucide-react";
import { formatNaira } from "../../utils/gameConstants";
import { avatarColorForName, resolveProfileImage } from "../../utils/media";

function greetingForHour(h) {
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

export default function TonyworldAdminDashboardHeader({
  user,
  overview,
  stats,
  pendingWithdrawals,
  loading,
  onRefresh,
  refreshing = false,
}) {
  const avatarUrl = resolveProfileImage(user);
  const initial = (user?.name || user?.username || "?").trim().charAt(0).toUpperCase();
  const pending = overview?.withdrawals_pending ?? pendingWithdrawals ?? 0;
  const depositsToday = overview ? formatNaira(overview.deposits_today) : "—";
  const platformToday = overview ? formatNaira(overview.platform_revenue_today ?? 0) : "—";
  const platformTotal = overview ? formatNaira(overview.platform_revenue_total ?? 0) : "—";
  const playersTotal =
    overview?.users_total ??
    user?.registered_players_total ??
    stats?.users_total ??
    stats?.community_players ??
    "—";
  const walletTotalRaw =
    user?.player_wallets_balance_total ??
    overview?.player_wallets_balance_total ??
    stats?.player_wallets_balance_total;
  const hasWalletTotal =
    walletTotalRaw != null &&
    (typeof walletTotalRaw === "number" || typeof walletTotalRaw === "string");
  const playerWalletsTotal =
    loading && !hasWalletTotal
      ? "…"
      : hasWalletTotal
        ? formatNaira(Number(walletTotalRaw) || 0)
        : "—";

  return (
    <header className="tonyworld-header">
      <div className="flex items-center justify-between gap-3 mb-5">
        <Link to="/profile" className="flex items-center gap-3 min-w-0 text-inherit no-underline">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt=""
              className="w-11 h-11 rounded-full object-cover border-2 border-white/30 shrink-0"
            />
          ) : (
            <div
              className="w-11 h-11 rounded-full flex items-center justify-center text-lg font-bold shrink-0 border-2 border-white/30"
              style={{ backgroundColor: avatarColorForName(user?.name) }}
            >
              {initial}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-sm text-violet-200">{greetingForHour(new Date().getHours())}</p>
            <p className="font-bold text-lg truncate">{user?.name}</p>
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-white/15 text-violet-50 border border-white/20 mt-1">
              <Shield size={11} aria-hidden />
              Admin
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => onRefresh?.()}
          disabled={refreshing || loading}
          className="p-2.5 rounded-full bg-white/10 hover:bg-white/15 disabled:opacity-50 shrink-0"
          aria-label="Refresh overview"
        >
          <RefreshCw size={20} className={refreshing ? "animate-spin" : ""} />
        </button>
      </div>

      <div className="tonyworld-wallet-card">
        <p className="text-xs uppercase tracking-wide text-violet-300/90 font-semibold">
          Platform snapshot
        </p>
        <div className="mt-2 flex items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-3xl sm:text-4xl font-bold tabular-nums tracking-tight">
              {loading ? "…" : playersTotal}
            </p>
            <p className="text-sm text-violet-200/90 mt-1">Registered players</p>
          </div>
          <div className="text-right shrink-0">
            <p className="text-2xl sm:text-3xl font-bold tabular-nums tracking-tight text-emerald-200">
              {playerWalletsTotal}
            </p>
            <p className="text-sm text-violet-200/90 mt-1">All player wallets</p>
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-white/10 grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-violet-300/80 text-xs">Platform revenue today</p>
            <p className="font-semibold tabular-nums text-emerald-200">
              {loading ? "…" : platformToday}
            </p>
          </div>
          <div className="text-right">
            <p className="text-violet-300/80 text-xs">Platform revenue (all time)</p>
            <p className="font-semibold tabular-nums text-emerald-200">
              {loading ? "…" : platformTotal}
            </p>
          </div>
          <div>
            <p className="text-violet-300/80 text-xs">Deposits today</p>
            <p className="font-semibold tabular-nums">{loading ? "…" : depositsToday}</p>
          </div>
          <div className="text-right">
            <p className="text-violet-300/80 text-xs">Pending payouts</p>
            <p
              className={`font-semibold tabular-nums ${
                !loading && Number(pending) > 0 ? "text-amber-200" : ""
              }`}
            >
              {loading ? "…" : pending}
            </p>
          </div>
        </div>
      </div>

      <div className="flex justify-around gap-2 mt-6 px-2">
        <Link to="/admin/users" className="tonyworld-quick-action">
          <span className="tonyworld-quick-action-icon">
            <Users size={22} strokeWidth={2.5} />
          </span>
          <span className="text-xs font-medium text-violet-100">Players</span>
        </Link>
        <Link to="/admin/withdrawals" className="tonyworld-quick-action">
          <span className="tonyworld-quick-action-icon">
            <Wallet size={22} strokeWidth={2.5} />
          </span>
          <span className="text-xs font-medium text-violet-100">Payouts</span>
        </Link>
        <Link to="/game-lobby" className="tonyworld-quick-action">
          <span className="tonyworld-quick-action-icon">
            <LayoutGrid size={22} strokeWidth={2.5} />
          </span>
          <span className="text-xs font-medium text-violet-100">Lobby</span>
        </Link>
        <Link to="/admin/announcements" className="tonyworld-quick-action">
          <span className="tonyworld-quick-action-icon">
            <Megaphone size={22} strokeWidth={2.5} />
          </span>
          <span className="text-xs font-medium text-violet-100">Alerts</span>
        </Link>
      </div>
    </header>
  );
}
