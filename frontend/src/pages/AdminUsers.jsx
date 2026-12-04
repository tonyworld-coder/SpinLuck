import { useCallback, useEffect, useState } from "react";
import {
  BadgeCheck,
  ChevronRight,
  Download,
  LoaderCircle,
  MailWarning,
  Search,
  Shield,
  Users,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";
import { useToast } from "../context/ToastContext";
import PaginationBar, { parsePaginated } from "../components/PaginationBar";
import { formatNaira, getUser } from "../utils/gameConstants";
import EmptyState from "../components/EmptyState";
import { TableRowsSkeleton } from "../components/Skeleton";
import AdminShell from "../components/AdminShell";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { avatarColorForName } from "../utils/media";
import {
  adminCardClass,
  adminInputClass,
  adminPrimaryBtn,
  adminSecondaryBtn,
} from "../components/admin/adminFormClasses";

function formatDate(value) {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return value;
  }
}

function PlayerAvatar({ name }) {
  const initial = (name || "?").trim().charAt(0).toUpperCase();
  return (
    <div
      className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold text-white shrink-0"
      style={{ backgroundColor: avatarColorForName(name) }}
    >
      {initial}
    </div>
  );
}

function VerifiedBadge({ verified }) {
  if (verified) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
        <BadgeCheck size={13} aria-hidden />
        Verified
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full">
      <MailWarning size={13} aria-hidden />
      Unverified
    </span>
  );
}

export default function AdminUsers() {
  useDocumentTitle("Players");
  const navigate = useNavigate();
  const { showToast } = useToast();
  const sessionUser = getUser();
  const [query, setQuery] = useState("");
  const [exporting, setExporting] = useState(false);
  const [suspensionLoading, setSuspensionLoading] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [users, setUsers] = useState([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [walletBalanceTotal, setWalletBalanceTotal] = useState(null);
  const [admins, setAdmins] = useState([]);
  const [adminsLoading, setAdminsLoading] = useState(true);
  const [roleLoading, setRoleLoading] = useState(false);
  const [verifyEmailLoading, setVerifyEmailLoading] = useState(false);
  const [verifyEmailUserId, setVerifyEmailUserId] = useState(null);

  const fetchAdmins = useCallback(async () => {
    try {
      setAdminsLoading(true);
      const res = await api.get("/admin/admins");
      setAdmins(res.data.admins ?? []);
    } catch (err) {
      showToast(err.response?.data?.message || "Could not load admins.", "error");
      setAdmins([]);
    } finally {
      setAdminsLoading(false);
    }
  }, [showToast]);

  const fetchUsers = useCallback(async (pageNum = 1, q = query) => {
    try {
      setLoading(true);
      setError("");
      const res = await api.get("/admin/users", {
        params: { page: pageNum, q: q || undefined },
      });
      const { rows, meta } = parsePaginated(res.data);
      setUsers(rows);
      setPage(meta.page);
      setLastPage(meta.lastPage);
      setTotal(meta.total);
      setWalletBalanceTotal(
        res.data?.wallet_balance_total != null
          ? Number(res.data.wallet_balance_total)
          : null,
      );
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load users.");
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    fetchUsers(page, query);
  }, [fetchUsers, page, query]);

  useEffect(() => {
    fetchAdmins();
  }, [fetchAdmins]);

  const runSearch = (e) => {
    e.preventDefault();
    setQuery(searchInput.trim());
    setPage(1);
  };

  const openDetail = async (userId) => {
    setSelectedId(userId);
    setDetail(null);
    setDetailLoading(true);
    try {
      const res = await api.get(`/admin/users/${userId}`);
      setDetail(res.data);
    } catch (err) {
      setDetail({ error: err.response?.data?.message || "Could not load user." });
    } finally {
      setDetailLoading(false);
    }
  };

  const closeDetail = () => {
    setSelectedId(null);
    setDetail(null);
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const res = await api.get("/admin/users/export", {
        params: { q: query || undefined },
        responseType: "blob",
      });
      const url = URL.createObjectURL(new Blob([res.data], { type: "text/csv" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `spinluck-players-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      showToast("Player export downloaded.");
    } catch (err) {
      showToast(err.response?.data?.message || "Export failed.", "error");
    } finally {
      setExporting(false);
    }
  };

  const changeRole = async (userId, role, displayName) => {
    const verb = role === "admin" ? "Make" : "Remove admin from";
    const extra =
      role === "admin"
        ? " They will have full admin access (withdrawals, maintenance, all player data)."
        : " They will be signed out immediately.";
    if (!window.confirm(`${verb} ${displayName}?${extra}`)) {
      return;
    }

    setRoleLoading(true);
    try {
      const res = await api.post(`/admin/users/${userId}/role`, { role });
      showToast(res.data.message);

      if (res.data.self_demoted) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/login", { replace: true });
        return;
      }

      await fetchAdmins();
      if (detail?.user?.id === userId) {
        closeDetail();
      }
      fetchUsers(page, query);
    } catch (err) {
      showToast(err.response?.data?.message || "Could not update role.", "error");
    } finally {
      setRoleLoading(false);
    }
  };

  const verifyPlayerEmail = async (userId, displayName, { fromList = false } = {}) => {
    if (
      !window.confirm(
        `Verify email for ${displayName}? Use this only after you confirm they own this address (e.g. support ticket).`,
      )
    ) {
      return;
    }

    setVerifyEmailLoading(true);
    setVerifyEmailUserId(userId);

    try {
      const res = await api.post(`/admin/users/${userId}/verify-email`);
      showToast(res.data.message, "success");

      if (detail?.user?.id === userId) {
        setDetail((prev) => ({
          ...prev,
          user: res.data.user,
        }));
      } else if (fromList) {
        setUsers((prev) =>
          prev.map((row) =>
            row.id === userId
              ? { ...row, email_verified_at: res.data.user?.email_verified_at ?? new Date().toISOString() }
              : row,
          ),
        );
      }

      fetchUsers(page, query);
    } catch (err) {
      showToast(err.response?.data?.message || "Could not verify email.", "error");
    } finally {
      setVerifyEmailLoading(false);
      setVerifyEmailUserId(null);
    }
  };

  const toggleSuspension = async () => {
    if (!detail?.user) return;
    const next = !detail.user.is_suspended;
    if (!window.confirm(`${next ? "Suspend" : "Unsuspend"} ${detail.user.name}?`)) {
      return;
    }
    setSuspensionLoading(true);
    try {
      const res = await api.post(`/admin/users/${detail.user.id}/suspension`, {
        suspended: next,
      });
      setDetail((prev) => ({
        ...prev,
        user: res.data.user,
      }));
      showToast(res.data.message);
      fetchUsers(page, query);
    } catch (err) {
      showToast(err.response?.data?.message || "Could not update suspension.", "error");
    } finally {
      setSuspensionLoading(false);
    }
  };

  return (
    <AdminShell
      icon={Users}
      title="Players"
      description="Search by name, email, username, or phone for support and fraud checks."
    >
      <div className={`${adminCardClass} mb-5`}>
        <div className="flex items-center gap-2 mb-3">
          <Shield className="text-violet-600" size={20} aria-hidden />
          <p className="text-sm font-semibold text-gray-900 dark:text-white">Platform admins</p>
        </div>
        <p className="text-xs text-gray-500 dark:text-slate-400 mb-3">
          Admins can approve withdrawals, manage players, and change site settings. Promote trusted
          verified players below; remove admin to return them to a normal account.
        </p>
        {adminsLoading ? (
          <p className="text-sm text-gray-500">Loading admins…</p>
        ) : admins.length === 0 ? (
          <p className="text-sm text-gray-500">No admins found.</p>
        ) : (
          <ul className="space-y-2">
            {admins.map((a) => (
              <li
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gray-100 dark:border-slate-700 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-gray-900 dark:text-white truncate">
                    {a.name}
                    {a.id === sessionUser?.id && (
                      <span className="text-violet-600 font-normal ml-1">(you)</span>
                    )}
                  </p>
                  <p className="text-xs text-gray-500 truncate">{a.email}</p>
                </div>
                {admins.length > 1 || a.id !== sessionUser?.id ? (
                  <button
                    type="button"
                    disabled={roleLoading || admins.length <= 1}
                    onClick={() => changeRole(a.id, "user", a.name)}
                    className={`${adminSecondaryBtn} text-xs py-2 px-3 disabled:opacity-50`}
                    title={
                      admins.length <= 1
                        ? "Promote another admin before removing the last one."
                        : "Remove admin access"
                    }
                  >
                    Remove admin
                  </button>
                ) : (
                  <span className="text-xs text-gray-400">Last admin</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={`${adminCardClass} mb-5`}>
        <p className="text-xs font-semibold uppercase tracking-wide text-violet-700 dark:text-violet-300">
          Total money in all player wallets
        </p>
        <p className="text-3xl font-bold tabular-nums text-gray-900 dark:text-white mt-1">
          {loading && walletBalanceTotal == null
            ? "…"
            : formatNaira(walletBalanceTotal ?? 0)}
        </p>
        <p className="text-xs text-gray-500 dark:text-slate-400 mt-1">
          Sum of every player balance shown in the list below. The same total is on the admin dashboard.
        </p>
      </div>
      <div className={`${adminCardClass} mb-5`}>
        <div className="flex flex-col sm:flex-row gap-3">
          <form onSubmit={runSearch} className="flex flex-1 gap-2 min-w-0">
            <div className="hub-bank-search-wrap mb-0 flex-1 min-w-0">
              <Search size={18} className="hub-bank-search-icon" aria-hidden />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Name, email, username, phone…"
                className="hub-bank-search-input"
              />
            </div>
            <button type="submit" className={adminPrimaryBtn}>
              Search
            </button>
            {query && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  setQuery("");
                  setPage(1);
                }}
                className={adminSecondaryBtn}
              >
                Clear
              </button>
            )}
          </form>
          <button
            type="button"
            onClick={exportCsv}
            disabled={exporting}
            className={`${adminSecondaryBtn} sm:shrink-0`}
          >
            {exporting ? (
              <LoaderCircle className="animate-spin" size={18} />
            ) : (
              <Download size={18} />
            )}
            Export CSV
          </button>
        </div>
        {query && (
          <p className="text-xs text-violet-700 bg-violet-50 rounded-lg px-3 py-2 mt-3">
            Showing results for <strong>{query}</strong>
          </p>
        )}
      </div>

      {error && (
        <div className="bg-red-50 text-red-800 border border-red-100 p-3 rounded-xl mb-4 text-sm">
          {error}
        </div>
      )}

      {loading && users.length === 0 ? (
        <TableRowsSkeleton rows={6} />
      ) : users.length === 0 ? (
        <EmptyState
          icon={Users}
          title={query ? "No players match your search" : "No players yet"}
          description={
            query
              ? `Try a different name, email, or username than “${query}”.`
              : "Registered players will appear here as people sign up."
          }
        />
      ) : (
        <>
          <div className="admin-card overflow-hidden hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50/90 dark:bg-slate-800/80 text-left text-xs uppercase tracking-wide text-gray-500">
                    <th className="p-4 font-semibold">Player</th>
                    <th className="p-4 font-semibold">Status</th>
                    <th className="p-4 font-semibold">Wallet</th>
                    <th className="p-4 font-semibold">Joined</th>
                    <th className="p-4 w-12" />
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr
                      key={u.id}
                      className="admin-player-row border-t border-gray-100 dark:border-slate-700"
                    >
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <PlayerAvatar name={u.name} />
                          <div>
                            <p className="font-semibold text-gray-900 dark:text-white">{u.name}</p>
                            <p className="text-gray-500 text-xs mt-0.5">{u.email}</p>
                            <p className="text-gray-400 text-xs">@{u.username}</p>
                          </div>
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="flex flex-col gap-1.5 items-start">
                          <VerifiedBadge verified={Boolean(u.email_verified_at)} />
                          {!u.email_verified_at && (
                            <button
                              type="button"
                              disabled={verifyEmailLoading && verifyEmailUserId === u.id}
                              onClick={() => verifyPlayerEmail(u.id, u.name, { fromList: true })}
                              className="text-xs font-semibold text-violet-700 hover:text-violet-900 underline disabled:opacity-50"
                            >
                              {verifyEmailLoading && verifyEmailUserId === u.id
                                ? "Verifying…"
                                : "Verify user email"}
                            </button>
                          )}
                          {u.is_suspended && (
                            <span className="text-xs font-semibold text-red-700 bg-red-50 px-2 py-0.5 rounded-full">
                              Suspended
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-4">
                        <p className="font-semibold tabular-nums">
                          {formatNaira(u.wallet?.balance ?? 0)}
                        </p>
                        {(u.wallet?.locked_balance ?? 0) > 0 && (
                          <p className="text-xs text-gray-500 mt-0.5">
                            Locked {formatNaira(u.wallet.locked_balance)}
                          </p>
                        )}
                      </td>
                      <td className="p-4 text-gray-600 dark:text-slate-300 text-xs">
                        {formatDate(u.created_at)}
                      </td>
                      <td className="p-4">
                        <button
                          type="button"
                          onClick={() => openDetail(u.id)}
                          className="inline-flex items-center gap-0.5 text-violet-600 font-semibold text-sm hover:text-violet-800"
                        >
                          View
                          <ChevronRight size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <ul className="md:hidden space-y-3">
            {users.map((u) => (
              <li key={u.id}>
                <button
                  type="button"
                  onClick={() => openDetail(u.id)}
                  className="admin-card w-full p-4 text-left flex items-center gap-3 hover:border-violet-200 transition"
                >
                  <PlayerAvatar name={u.name} />
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold truncate">{u.name}</p>
                    <p className="text-xs text-gray-500 truncate">{u.email}</p>
                    <div className="flex flex-wrap gap-1.5 mt-2 items-center">
                      <VerifiedBadge verified={Boolean(u.email_verified_at)} />
                      {!u.email_verified_at && (
                        <button
                          type="button"
                          disabled={verifyEmailLoading && verifyEmailUserId === u.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            verifyPlayerEmail(u.id, u.name, { fromList: true });
                          }}
                          className="text-xs font-semibold text-violet-700 underline disabled:opacity-50"
                        >
                          Verify user email
                        </button>
                      )}
                      {u.is_suspended && (
                        <span className="text-xs font-semibold text-red-700 bg-red-50 px-2 py-0.5 rounded-full">
                          Suspended
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-semibold text-sm tabular-nums">
                      {formatNaira(u.wallet?.balance ?? 0)}
                    </p>
                    <ChevronRight className="text-gray-400 ml-auto mt-2" size={18} />
                  </div>
                </button>
              </li>
            ))}
          </ul>

          <PaginationBar page={page} lastPage={lastPage} onPageChange={setPage} />
          {total > 0 && (
            <p className="text-center text-xs text-gray-400 mt-2">
              {total} player{total === 1 ? "" : "s"} total
            </p>
          )}
        </>
      )}

      {selectedId && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={closeDetail}
        >
          <div
            className="admin-detail-panel bg-white dark:bg-slate-900 w-full max-w-md h-full shadow-2xl overflow-y-auto flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-br from-violet-600 to-indigo-800 px-5 pt-6 pb-8 text-white relative">
              <button
                type="button"
                onClick={closeDetail}
                aria-label="Close"
                className="absolute top-4 right-4 p-2 rounded-full bg-white/15 hover:bg-white/25"
              >
                <X size={20} />
              </button>
              {detailLoading && (
                <div className="flex justify-center py-8">
                  <LoaderCircle className="animate-spin" size={32} />
                </div>
              )}
              {!detailLoading && detail?.user && (
                <div className="flex items-center gap-3 pr-10">
                  <PlayerAvatar name={detail.user.name} />
                  <div>
                    <p className="font-bold text-lg leading-tight">{detail.user.name}</p>
                    <p className="text-violet-100 text-sm truncate">{detail.user.email}</p>
                  </div>
                </div>
              )}
            </div>

            <div className="flex-1 px-5 py-5 -mt-4">
              {!detailLoading && detail?.error && (
                <p className="text-red-600 text-sm">{detail.error}</p>
              )}
              {!detailLoading && detail?.user && (
                <div className="space-y-5 text-sm">
                  <div className="admin-card p-4 -mt-2">
                    <p className="text-gray-500 text-xs">
                      @{detail.user.username} · {detail.user.phone || "No phone"}
                    </p>
                    <div className="flex flex-wrap gap-2 mt-3">
                      <VerifiedBadge verified={Boolean(detail.user.email_verified_at)} />
                      {detail.user.is_suspended && (
                        <span className="text-xs font-semibold text-red-700 bg-red-50 px-2 py-0.5 rounded-full">
                          Suspended
                        </span>
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-semibold uppercase text-gray-400 mb-2">Activity</p>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { label: "Games played", value: detail.stats.games_played },
                        { label: "Referrals", value: detail.stats.referrals_count },
                        {
                          label: "Deposits",
                          value: formatNaira(detail.stats.deposits_success),
                          wide: true,
                        },
                        {
                          label: "Withdrawals",
                          value: detail.stats.withdrawals_count,
                          wide: true,
                        },
                      ].map(({ label, value, wide }) => (
                        <div
                          key={label}
                          className={`rounded-xl bg-violet-50/80 dark:bg-violet-950/40 p-3 ${wide ? "col-span-2" : ""}`}
                        >
                          <p className="text-gray-500 text-xs">{label}</p>
                          <p className="font-bold text-gray-900 dark:text-white mt-0.5">{value}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="text-xs text-gray-500 space-y-1.5 border-t border-gray-100 pt-4">
                    <p>
                      Referral code:{" "}
                      <span className="font-mono text-gray-800 dark:text-slate-200">
                        {detail.user.referral_code || "—"}
                      </span>
                    </p>
                    <p>
                      Email verified:{" "}
                      {detail.user.email_verified_at
                        ? formatDate(detail.user.email_verified_at)
                        : "No"}
                    </p>
                    <p>Joined: {formatDate(detail.user.created_at)}</p>
                  </div>

                  {!detail.user.email_verified_at && (
                    <button
                      type="button"
                      onClick={() => verifyPlayerEmail(detail.user.id, detail.user.name)}
                      disabled={
                        verifyEmailLoading ||
                        suspensionLoading ||
                        roleLoading
                      }
                      className="w-full py-3.5 rounded-xl font-semibold text-sm bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 shadow-sm"
                    >
                      {verifyEmailLoading ? (
                        <LoaderCircle className="animate-spin mx-auto" size={20} />
                      ) : (
                        "Verify user email"
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={toggleSuspension}
                    disabled={suspensionLoading || roleLoading || verifyEmailLoading}
                    className={`w-full py-3.5 rounded-xl font-semibold text-sm shadow-sm ${
                      detail.user.is_suspended
                        ? "bg-emerald-600 text-white hover:bg-emerald-700"
                        : "bg-red-600 text-white hover:bg-red-700"
                    } disabled:opacity-50`}
                  >
                    {suspensionLoading ? (
                      <LoaderCircle className="animate-spin mx-auto" size={20} />
                    ) : detail.user.is_suspended ? (
                      "Lift suspension"
                    ) : (
                      "Suspend player"
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={
                      roleLoading ||
                      !detail.user.email_verified_at ||
                      detail.user.is_suspended
                    }
                    onClick={() => changeRole(detail.user.id, "admin", detail.user.name)}
                    className="w-full py-3.5 rounded-xl font-semibold text-sm border-2 border-violet-200 text-violet-800 hover:bg-violet-50 dark:border-violet-800 dark:text-violet-200 dark:hover:bg-violet-950/40 disabled:opacity-50"
                  >
                    {roleLoading ? (
                      <LoaderCircle className="animate-spin mx-auto" size={20} />
                    ) : (
                      "Make admin"
                    )}
                  </button>
                  {!detail.user.email_verified_at && (
                    <p className="text-xs text-amber-700 dark:text-amber-300 text-center">
                      Use verify user email above if they cannot receive the automated message.
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
