import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownToLine,
  Eye,
  EyeOff,
  History,
  Plus,
  RefreshCw,
} from "lucide-react";
import { formatNaira, isEmailVerified } from "../../utils/gameConstants";
import { avatarColorForName, resolveProfileImage } from "../../utils/media";

const HIDE_BALANCE_KEY = "spinluck_hide_dashboard_balance";

function greetingForHour(h) {
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function maskAmount(formatted) {
  return formatted.replace(/[\d,.]/g, "•");
}

export default function TonyworldDashboardHeader({ user, stats, onRefresh, refreshing = false }) {
  const [hideBalance, setHideBalance] = useState(() => {
    try {
      return localStorage.getItem(HIDE_BALANCE_KEY) === "1";
    } catch {
      return false;
    }
  });

  const toggleHide = useCallback(() => {
    setHideBalance((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(HIDE_BALANCE_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const balance = Number(stats?.available_balance ?? 0);
  const locked = Number(stats?.locked_balance ?? 0);
  const won = Number(stats?.total_winnings ?? 0);
  const formattedBalance = formatNaira(balance);
  const displayBalance = hideBalance ? maskAmount(formattedBalance) : formattedBalance;

  const avatarUrl = resolveProfileImage(user);
  const initial = (user?.name || user?.username || "?").trim().charAt(0).toUpperCase();
  const verified = isEmailVerified(user);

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
            <div className="flex flex-wrap gap-1.5 mt-1">
              {verified && (
                <span className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-emerald-400/25 text-emerald-100 border border-emerald-300/30">
                  Verified
                </span>
              )}
              {won > 0 && (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-400/25 text-amber-50 border border-amber-200/30">
                  Winner
                </span>
              )}
            </div>
          </div>
        </Link>
      </div>

      <div className="tonyworld-wallet-card">
        <div className="flex items-center justify-between mb-1">
          <button
            type="button"
            onClick={() => onRefresh?.()}
            disabled={refreshing}
            className="p-2 rounded-full bg-white/10 hover:bg-white/15 disabled:opacity-50"
            aria-label="Refresh balance"
          >
            <RefreshCw size={18} className={refreshing ? "animate-spin" : ""} />
          </button>
          <button
            type="button"
            onClick={toggleHide}
            className="p-2 rounded-full bg-white/10 hover:bg-white/15"
            aria-label={hideBalance ? "Show balance" : "Hide balance"}
          >
            {hideBalance ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>

        <p className="text-3xl sm:text-4xl font-bold tabular-nums tracking-tight mt-2">
          {displayBalance}
        </p>
        <p className="text-sm text-violet-200/90 mt-1">Available balance</p>

        <div className="mt-4 pt-4 border-t border-white/10 grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-violet-300/80 text-xs">Locked in games</p>
            <p className="font-semibold tabular-nums">
              {hideBalance ? "••••" : formatNaira(locked)}
            </p>
          </div>
          <div>
            <p className="text-violet-300/80 text-xs">Total winnings</p>
            <p className="font-semibold tabular-nums text-emerald-200">
              {hideBalance ? "••••" : formatNaira(won)}
            </p>
          </div>
        </div>
      </div>

      <div className="flex justify-around gap-2 mt-6 px-2">
        <Link to="/wallet" className="tonyworld-quick-action">
          <span className="tonyworld-quick-action-icon">
            <Plus size={22} strokeWidth={2.5} />
          </span>
          <span className="text-xs font-medium text-violet-100">Fund wallet</span>
        </Link>
        <Link to="/wallet" className="tonyworld-quick-action">
          <span className="tonyworld-quick-action-icon">
            <ArrowDownToLine size={22} strokeWidth={2.5} />
          </span>
          <span className="text-xs font-medium text-violet-100">Withdraw</span>
        </Link>
        <Link to="/transactions" className="tonyworld-quick-action">
          <span className="tonyworld-quick-action-icon">
            <History size={22} strokeWidth={2.5} />
          </span>
          <span className="text-xs font-medium text-violet-100">History</span>
        </Link>
      </div>
    </header>
  );
}
