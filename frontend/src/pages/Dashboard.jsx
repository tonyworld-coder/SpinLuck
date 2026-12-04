import { useEffect, useMemo, useState } from "react";

import { Link } from "react-router-dom";

import api from "../api/axios";

import Loader from "../components/Loader";

import LeaderboardPanel from "../components/LeaderboardPanel";
import ReferralCard from "../components/ReferralCard";
import PersonalStatsPanel from "../components/PersonalStatsPanel";
import AchievementsPanel from "../components/AchievementsPanel";
import TonyworldDashboardHeader from "../components/dashboard/TonyworldDashboardHeader";
import TonyworldAdminDashboardHeader from "../components/dashboard/TonyworldAdminDashboardHeader";
import AdminDashboardBody from "../components/dashboard/AdminDashboardBody";
import DashboardServicesRow from "../components/dashboard/DashboardServicesRow";
import DashboardOffersCarousel from "../components/dashboard/DashboardOffersCarousel";
import TonyworldLiveGames from "../components/dashboard/TonyworldLiveGames";
import "../components/dashboard/dashboardTonyworld.css";

import { getUser, isAdmin } from "../utils/gameConstants";
import {
  WALLET_BALANCE_REFRESH_EVENT,
  WALLET_BALANCE_UPDATED_EVENT,
} from "../utils/walletBalance";
import { usePageVisible } from "../hooks/usePageVisible";
import { DashboardPlayerSkeleton } from "../components/Skeleton";

/** Keep wallet/player totals when overview API is cached or partially deployed. */
function mergeAdminOverview(prev, next, fallbacks = {}) {
  const merged =
    next && typeof next === "object" ? { ...(prev ?? {}), ...next } : { ...(prev ?? {}) };
  if (merged.player_wallets_balance_total == null) {
    merged.player_wallets_balance_total =
      prev?.player_wallets_balance_total ?? fallbacks.player_wallets_balance_total;
  }
  if (merged.users_total == null) {
    merged.users_total = prev?.users_total ?? fallbacks.users_total;
  }
  return merged;
}

export default function Dashboard() {

  const [stats, setStats] = useState(null);

  const [user, setUser] = useState(() => getUser());

  const [pendingWithdrawals, setPendingWithdrawals] = useState(0);

  const [pendingLoading, setPendingLoading] = useState(() => isAdmin());

  const [adminOverview, setAdminOverview] = useState(null);

  const [overviewLoading, setOverviewLoading] = useState(() => isAdmin());

  const [loadError, setLoadError] = useState("");

  const [nowTick, setNowTick] = useState(Date.now());

  const [statsRefreshing, setStatsRefreshing] = useState(false);

  const adminUser = user?.role === "admin" || isAdmin();
  const pageVisible = usePageVisible();

  const liveGamesKey =
    stats?.live_games?.map((g) => `${g.id}:${g.status}`).join("|") ?? "";

  const hasActiveLobby = useMemo(() => {
    if (!stats?.live_games?.length) return false;
    return stats.live_games.some(
      (g) =>
        g.status === "lobby_open" ||
        g.status === "countdown" ||
        g.status === "starting" ||
        g.status === "running",
    );
  }, [liveGamesKey, stats?.live_games]);



  const fetchPlayerStats = async (manual = false) => {
    if (manual) setStatsRefreshing(true);
    try {
      const statsRes = await api.get("/dashboard/stats");
      setStats(statsRes.data);
    } finally {
      if (manual) setStatsRefreshing(false);
    }
  };



  useEffect(() => {

    const load = async () => {

      try {

        setLoadError("");

        const meRes = await api.get("/me");

        setUser(meRes.data);

        localStorage.setItem("user", JSON.stringify(meRes.data));

        if (meRes.data?.role === "admin") {
          setAdminOverview({
            users_total: meRes.data.registered_players_total,
            player_wallets_balance_total: meRes.data.player_wallets_balance_total,
          });

          const statsRes = await api.get("/dashboard/stats");
          setStats(statsRes.data);

          try {
            const [pendingRes, overviewRes] = await Promise.all([
              api.get("/admin/withdrawals/pending-count"),
              api.get("/admin/overview"),
            ]);
            setPendingWithdrawals(pendingRes.data?.count ?? 0);
            setAdminOverview((prev) =>
              mergeAdminOverview(prev, overviewRes.data, {
                users_total:
                  meRes.data.registered_players_total ??
                  statsRes.data?.users_total ??
                  statsRes.data?.community_players,
                player_wallets_balance_total:
                  meRes.data.player_wallets_balance_total ??
                  statsRes.data?.player_wallets_balance_total,
              }),
            );
          } catch (overviewErr) {
            console.error(overviewErr);
            setAdminOverview((prev) =>
              mergeAdminOverview(prev, null, {
                users_total:
                  meRes.data.registered_players_total ??
                  statsRes.data?.users_total ??
                  statsRes.data?.community_players,
                player_wallets_balance_total:
                  meRes.data.player_wallets_balance_total ??
                  statsRes.data?.player_wallets_balance_total,
              }),
            );
          } finally {
            setPendingLoading(false);
            setOverviewLoading(false);
          }

          return;
        }

        const statsRes = await api.get("/dashboard/stats");

        setStats(statsRes.data);
        setPendingLoading(false);
        setOverviewLoading(false);

      } catch (err) {

        console.error(err);



        if (err.response?.status === 401) {

          return;

        }



        setLoadError(
          err.response?.status === 429
            ? "Too many requests — wait about a minute, then tap Retry."
            : err.response?.data?.message ||
                err.message ||
                "Could not load dashboard. Please try again.",
        );
        setPendingLoading(false);
        setOverviewLoading(false);
      }

    };



    load();

  }, []);



  useEffect(() => {
    if (adminUser) return;

    const onWalletRefresh = () => {
      fetchPlayerStats();
    };

    const onWalletBalanceUpdated = (event) => {
      const detail = event.detail;
      if (!detail || typeof detail !== "object") {
        return;
      }

      setStats((prev) => {
        if (!prev) {
          return prev;
        }

        return {
          ...prev,
          available_balance:
            detail.available_balance ?? detail.balance ?? prev.available_balance,
          balance: detail.balance ?? prev.balance,
          locked_balance: detail.locked_balance ?? prev.locked_balance,
        };
      });
    };

    window.addEventListener(WALLET_BALANCE_REFRESH_EVENT, onWalletRefresh);
    window.addEventListener(WALLET_BALANCE_UPDATED_EVENT, onWalletBalanceUpdated);

    return () => {
      window.removeEventListener(WALLET_BALANCE_REFRESH_EVENT, onWalletRefresh);
      window.removeEventListener(WALLET_BALANCE_UPDATED_EVENT, onWalletBalanceUpdated);
    };
  }, [adminUser]);

  useEffect(() => {
    if (adminUser || !pageVisible) return;

    fetchPlayerStats();

    const pollMs = hasActiveLobby ? 4000 : 8000;

    const interval = setInterval(fetchPlayerStats, pollMs);

    return () => clearInterval(interval);
  }, [adminUser, pageVisible, hasActiveLobby]);

  useEffect(() => {
    if (!adminUser || !pageVisible) return;

    const refreshAdmin = async () => {
      try {
        const [pendingRes, overviewRes, statsRes] = await Promise.all([
          api.get("/admin/withdrawals/pending-count"),
          api.get("/admin/overview"),
          api.get("/dashboard/stats"),
        ]);
        setPendingWithdrawals(pendingRes.data?.count ?? 0);
        setAdminOverview((prev) =>
          mergeAdminOverview(prev, overviewRes.data, {
            users_total: statsRes.data?.users_total ?? statsRes.data?.community_players,
            player_wallets_balance_total: statsRes.data?.player_wallets_balance_total,
          }),
        );
        setStats(statsRes.data);
      } catch {
        // ignore background refresh errors
      }
    };

    const interval = setInterval(refreshAdmin, 60000);
    return () => clearInterval(interval);
  }, [adminUser, pageVisible]);



  const refreshAdminDashboard = async (manual = false) => {
    if (manual) setStatsRefreshing(true);
    try {
      const statsRes = await api.get("/dashboard/stats");
      setStats(statsRes.data);

      try {
        const [pendingRes, overviewRes] = await Promise.all([
          api.get("/admin/withdrawals/pending-count"),
          api.get("/admin/overview"),
        ]);
        setPendingWithdrawals(pendingRes.data?.count ?? 0);
        setAdminOverview((prev) =>
          mergeAdminOverview(prev, overviewRes.data, {
            users_total: statsRes.data?.users_total ?? statsRes.data?.community_players,
            player_wallets_balance_total: statsRes.data?.player_wallets_balance_total,
          }),
        );
      } catch {
        setAdminOverview((prev) =>
          mergeAdminOverview(prev, null, {
            users_total: statsRes.data?.users_total ?? statsRes.data?.community_players,
            player_wallets_balance_total: statsRes.data?.player_wallets_balance_total,
          }),
        );
      }
    } finally {
      if (manual) setStatsRefreshing(false);
    }
  };

  useEffect(() => {
    if (!adminUser) return;

    if (!hasActiveLobby) return;

    const timer = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [adminUser, hasActiveLobby]);

  useEffect(() => {

    if (adminUser) return;



    const lobbyCountdown = stats?.live_games?.some(
      (g) =>
        g.status === "lobby_open" ||
        g.status === "countdown" ||
        g.status === "starting",
    );

    if (!lobbyCountdown) return;



    const timer = setInterval(() => setNowTick(Date.now()), 1000);



    return () => clearInterval(timer);

  }, [adminUser, stats?.live_games]);



  if (!user) {

    return <Loader text="Loading dashboard..." />;

  }



  if (!adminUser && !stats) {

    if (loadError) {

      return (

        <div className="bg-red-50 border border-red-200 text-red-800 p-4 rounded-xl">

          <p className="font-medium">{loadError}</p>

          <button

            type="button"

            onClick={() => window.location.reload()}

            className="mt-3 text-sm underline"

          >

            Retry

          </button>

        </div>

      );

    }



    return (
      <div>
        <DashboardPlayerSkeleton />
      </div>
    );

  }



  if (adminUser) {
    return (
      <div className="player-dashboard-tonyworld">
        <TonyworldAdminDashboardHeader
          user={user}
          overview={adminOverview}
          stats={stats}
          pendingWithdrawals={pendingWithdrawals}
          loading={overviewLoading || pendingLoading}
          onRefresh={() => refreshAdminDashboard(true)}
          refreshing={statsRefreshing}
        />
        <div className="tonyworld-body">
          <AdminDashboardBody
            overview={adminOverview}
            pendingWithdrawals={pendingWithdrawals}
            overviewLoading={overviewLoading || pendingLoading}
            stats={stats}
            nowTick={nowTick}
          />
        </div>
      </div>
    );
  }



  return (
    <div className="player-dashboard-tonyworld">
      <TonyworldDashboardHeader
        user={user}
        stats={stats}
        onRefresh={() => fetchPlayerStats(true)}
        refreshing={statsRefreshing}
      />

      <div className="tonyworld-body">
        {(Number(stats.available_balance) <= 0 || Number(stats.games_played) === 0) && (
          <section className="tonyworld-section-card mt-4 border-violet-100 bg-violet-50/80">
            <h2 className="font-bold text-violet-900 text-sm mb-2">Getting started</h2>
            <ol className="list-decimal pl-4 text-xs space-y-1 text-violet-900/90">
              <li>
                <Link to="/wallet" className="font-semibold underline">
                  Fund your wallet
                </Link>
              </li>
              <li>
                <Link to="/bank-accounts" className="font-semibold underline">
                  Add a bank account
                </Link>
              </li>
              <li>
                <Link to="/game-lobby" className="font-semibold underline">
                  Join a game
                </Link>
              </li>
            </ol>
          </section>
        )}

        <DashboardServicesRow />

        <TonyworldLiveGames games={stats.live_games ?? []} nowTick={nowTick} />

        <DashboardOffersCarousel communityPlayers={stats.community_players ?? 0} />

        <LeaderboardPanel compact />

        <PersonalStatsPanel />

        <div id="referral">
          <ReferralCard />
        </div>

        <div id="achievements">
          <AchievementsPanel />
        </div>
      </div>
    </div>
  );

}


