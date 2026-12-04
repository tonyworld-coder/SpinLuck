import { Link } from "react-router-dom";
import { ChevronRight, LayoutGrid, Megaphone, Swords, Users, Wallet, Wrench } from "lucide-react";
import { formatNaira } from "../../utils/gameConstants";
import {
  formatPaystackFloatRecommended,
  paystackFloatBreakdown,
} from "../../utils/adminTreasury";
import TonyworldLiveGames from "./TonyworldLiveGames";

function StatTile({ label, value, alert, loading, to }) {
  const inner = (
    <div
      className={`rounded-2xl border p-4 ${
        alert
          ? "border-amber-200 bg-amber-50/80"
          : "border-gray-100 bg-gray-50/80"
      }`}
    >
      <p className="text-xs font-medium text-gray-500">{label}</p>
      <p className="text-xl font-bold text-gray-900 mt-1 tabular-nums">
        {loading ? "…" : value}
      </p>
    </div>
  );

  if (to) {
    return (
      <Link to={to} className="block hover:opacity-90 transition">
        {inner}
      </Link>
    );
  }

  return inner;
}

export default function AdminDashboardBody({
  overview,
  pendingWithdrawals,
  overviewLoading,
  stats,
  nowTick,
}) {
  const pending = overview?.withdrawals_pending ?? pendingWithdrawals ?? 0;

  const adminLinks = [
    {
      to: "/admin/users",
      title: "Browse players",
      description: "Search, export, suspend accounts",
      icon: Users,
    },
    {
      to: "/admin/withdrawals",
      title: "Review withdrawals",
      description: "Retry Paystack transfers, reject pending",
      icon: Wallet,
    },
    {
      to: "/admin/announcements",
      title: "Announcements",
      description: "Broadcast banners to players",
      icon: Megaphone,
    },
    {
      to: "/admin/two-man-spin",
      title: "2-Players Game",
      description: "Visibility and stake options",
      icon: Swords,
    },
    {
      to: "/admin/maintenance",
      title: "Maintenance mode",
      description: "Block players; grant trusted testers",
      icon: Wrench,
    },
    {
      to: "/game-lobby",
      title: "Game lobby",
      description: "Create games and monitor live lobbies",
      icon: LayoutGrid,
    },
  ];

  const playerFundsTotal =
    overview?.player_wallets_balance_total ?? stats?.player_wallets_balance_total;
  const playerFundsLocked = overview?.player_wallets_locked_total;
  const playerFundsAvailable = overview?.player_wallets_available_total;
  const pendingPayoutAmount = overview?.withdrawals_pending_amount;
  const paystackFloat = formatPaystackFloatRecommended(overview);
  const treasury = paystackFloatBreakdown(overview);

  return (
    <>
      <section className="tonyworld-section-card mt-4 border-violet-100 dark:border-violet-900/50 bg-gradient-to-br from-violet-50/80 to-white dark:from-violet-950/40 dark:to-slate-900">
        <div className="mb-3">
          <h2 className="font-bold text-gray-900 dark:text-slate-50">Treasury &amp; player liability</h2>
          <p className="text-xs text-gray-600 dark:text-slate-300 mt-1 leading-relaxed">
            Player wallets are what you owe in the app. Paystack pays players via{" "}
            <strong>Transfers</strong> from your Paystack balance. With{" "}
            <strong>settled-next-day</strong> payouts, most deposit money sits in your{" "}
            <strong>settlement bank</strong> — treat{" "}
            <strong>Paystack available + bank</strong> as one pool for players, not Paystack alone.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-2xl border border-violet-200 dark:border-violet-800 bg-white dark:bg-slate-800 p-4 shadow-sm">
            <p className="text-xs font-medium text-violet-800 dark:text-violet-200">
              Total player liability (all wallets)
            </p>
            <p className="text-2xl font-bold text-gray-900 dark:text-slate-50 mt-1 tabular-nums">
              {overviewLoading
                ? "…"
                : playerFundsTotal != null && playerFundsTotal !== undefined
                  ? formatNaira(Number(playerFundsTotal) || 0)
                  : "—"}
            </p>
            <p className="text-xs text-gray-500 mt-2">All registered players (role: user)</p>
          </div>
          <div className="rounded-2xl border border-gray-100 dark:border-slate-600 bg-white dark:bg-slate-800 p-4">
            <p className="text-xs font-medium text-gray-600 dark:text-slate-300">Available vs locked</p>
            <p className="text-sm font-semibold text-gray-900 dark:text-slate-100 mt-2 tabular-nums">
              {overviewLoading ? "…" : formatNaira(playerFundsAvailable ?? 0)}{" "}
              <span className="font-normal text-gray-500">withdrawable</span>
            </p>
            <p className="text-sm font-semibold text-gray-900 dark:text-slate-100 mt-1 tabular-nums">
              {overviewLoading ? "…" : formatNaira(playerFundsLocked ?? 0)}{" "}
              <span className="font-normal text-gray-500">locked (games / payouts)</span>
            </p>
            {!overviewLoading && Number(pendingPayoutAmount) > 0 && (
              <p className="text-xs text-amber-800 dark:text-amber-200 mt-2">
                Pending payout queue: {formatNaira(pendingPayoutAmount)}
              </p>
            )}
          </div>
          <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/80 dark:bg-emerald-950/30 p-4">
            <p className="text-xs font-medium text-emerald-900 dark:text-emerald-200">
              Paystack float target (for Transfers)
            </p>
            <p className="text-2xl font-bold text-gray-900 dark:text-slate-50 mt-1 tabular-nums">
              {overviewLoading ? "…" : paystackFloat ?? "—"}
            </p>
            {treasury && !overviewLoading ? (
              <p className="text-xs text-emerald-900/80 dark:text-emerald-100/80 mt-2 leading-relaxed">
                {formatNaira(treasury.buffer)} ops buffer (
                {formatNaira(treasury.perBlock)} × {treasury.blocks} block
                {treasury.blocks === 1 ? "" : "s"}, {treasury.players.toLocaleString()} players)
                {treasury.pending > 0
                  ? ` + ${formatNaira(treasury.pending)} queued withdrawals`
                  : " + no queued withdrawals"}
                . Top up Paystack if available balance falls below this.
              </p>
            ) : null}
          </div>
          <div className="rounded-2xl border border-sky-200 dark:border-sky-900 bg-sky-50/80 dark:bg-sky-950/30 p-4">
            <p className="text-xs font-medium text-sky-900 dark:text-sky-200">
              Safe company withdrawal (manual check)
            </p>
            <p className="text-xs text-sky-950/90 dark:text-sky-100/90 mt-2 leading-relaxed">
              {overviewLoading || !treasury ? (
                "…"
              ) : (
                <>
                  Approx. company surplus ≈{" "}
                  <strong>(Paystack available + settlement bank balance)</strong>
                  {" − "}
                  {formatNaira(treasury.liability)} player liability
                  {treasury.pending > 0
                    ? ` − ${formatNaira(treasury.pending)} queued payouts`
                    : ""}
                  {" − "}ops buffer. Only move to personal use after this check; keep enough in
                  Paystack for the float target on the left.
                </>
              )}
            </p>
          </div>
        </div>
      </section>

      <section className="tonyworld-section-card mt-4 border-emerald-100 dark:border-emerald-900/50 bg-gradient-to-br from-emerald-50/60 to-white dark:from-emerald-950/30 dark:to-slate-900">
        <div className="mb-3">
          <h2 className="font-bold text-gray-900 dark:text-slate-50">Platform revenue</h2>
          <p className="text-xs text-gray-600 dark:text-slate-300 mt-1 leading-relaxed">
            Your commission from <strong>completed</strong> games: entry pool × platform % on each
            game plan. Excludes payment-provider fees and uncredited cancelled lobbies.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-800 p-4 shadow-sm">
            <p className="text-xs font-medium text-emerald-800 dark:text-emerald-200">Today</p>
            <p className="text-2xl font-bold text-gray-900 dark:text-slate-50 mt-1 tabular-nums">
              {overviewLoading
                ? "…"
                : formatNaira(Number(overview?.platform_revenue_today) || 0)}
            </p>
          </div>
          <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-800 p-4 shadow-sm">
            <p className="text-xs font-medium text-emerald-800 dark:text-emerald-200">Last 7 days</p>
            <p className="text-2xl font-bold text-gray-900 dark:text-slate-50 mt-1 tabular-nums">
              {overviewLoading
                ? "…"
                : formatNaira(Number(overview?.platform_revenue_7d) || 0)}
            </p>
          </div>
          <div className="rounded-2xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50/80 dark:bg-emerald-950/40 p-4 shadow-sm">
            <p className="text-xs font-medium text-emerald-900 dark:text-emerald-100">All time</p>
            <p className="text-2xl font-bold text-gray-900 dark:text-slate-50 mt-1 tabular-nums">
              {overviewLoading
                ? "…"
                : formatNaira(Number(overview?.platform_revenue_total) || 0)}
            </p>
          </div>
        </div>
      </section>

      <section className="tonyworld-section-card mt-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-gray-900">Today &amp; activity</h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <StatTile
            label="New players (7d)"
            value={overview?.users_new_7d ?? "—"}
            loading={overviewLoading}
          />
          <StatTile
            label="Live games"
            value={overview?.games_active ?? "—"}
            loading={overviewLoading}
          />
          <StatTile
            label="Completed today"
            value={overview?.games_completed_today ?? "—"}
            loading={overviewLoading}
          />
          <StatTile
            label="Pending withdrawals"
            value={pending}
            alert={!overviewLoading && Number(pending) > 0}
            loading={overviewLoading}
            to="/admin/withdrawals"
          />
          <StatTile
            label="Failed payouts (7d)"
            value={overview?.withdrawals_failed_7d ?? "—"}
            alert={!overviewLoading && Number(overview?.withdrawals_failed_7d) > 0}
            loading={overviewLoading}
            to="/admin/withdrawals"
          />
        </div>
      </section>

      <TonyworldLiveGames
        games={stats?.live_games ?? []}
        nowTick={nowTick}
        allowJoin={false}
        adminLiveSection
      />

      <section className="tonyworld-section-card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-gray-900">Admin tools</h2>
          <Link
            to="/admin/users"
            className="text-xs font-semibold text-violet-600 flex items-center gap-0.5"
          >
            Open admin <ChevronRight size={14} />
          </Link>
        </div>
        <ul className="space-y-2">
          {adminLinks.map(({ to, title, description, icon: Icon }) => (
            <li key={to}>
              <Link
                to={to}
                className="flex items-center gap-3 rounded-xl border border-gray-100 px-3 py-3 hover:border-violet-200 hover:bg-violet-50/50 transition"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
                  <Icon size={20} aria-hidden />
                </span>
                <span className="min-w-0">
                  <p className="font-semibold text-sm text-gray-900">{title}</p>
                  <p className="text-xs text-gray-500 truncate">{description}</p>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
