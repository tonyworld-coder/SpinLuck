import { useCallback, useEffect, useState } from "react";
import { LoaderCircle, RefreshCw, Wallet as WalletIcon } from "lucide-react";
import api from "../api/axios";
import ConfirmModal from "../components/ConfirmModal";
import PaginationBar, { parsePaginated } from "../components/PaginationBar";
import { formatNaira } from "../utils/gameConstants";
import { useToast } from "../context/ToastContext";
import EmptyState from "../components/EmptyState";
import { TableRowsSkeleton } from "../components/Skeleton";
import AdminShell from "../components/AdminShell";
import AdminHelpCallout from "../components/AdminHelpCallout";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "pending", label: "Pending" },
  { id: "processing", label: "Processing" },
  { id: "paid", label: "Paid" },
  { id: "failed", label: "Failed" },
  { id: "rejected", label: "Rejected" },
];

function statusBadgeClass(status) {
  switch (status) {
    case "paid":
      return "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300";
    case "pending":
      return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-200";
    case "processing":
      return "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300";
    case "failed":
      return "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300";
    case "rejected":
      return "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300";
    default:
      return "bg-gray-100 text-gray-700 dark:bg-slate-700 dark:text-slate-200";
  }
}

export default function AdminWithdrawals() {
  useDocumentTitle("Withdrawals");
  const { showToast } = useToast();
  const [withdrawals, setWithdrawals] = useState([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("pending");
  const [pendingCount, setPendingCount] = useState(0);
  const [pendingAction, setPendingAction] = useState(null);
  const [error, setError] = useState("");
  const [confirmModal, setConfirmModal] = useState(null);

  const fetchWithdrawals = useCallback(async (pageNum = 1, statusFilter = filter) => {
    try {
      setLoading(true);
      setError("");

      const res = await api.get("/admin/withdrawals", {
        params: {
          page: pageNum,
          status: statusFilter,
        },
      });

      const { rows, meta } = parsePaginated(res.data);

      if (rows.length === 0 && meta.page > 1) {
        setPage(meta.page - 1);
        return;
      }

      setWithdrawals(rows);
      setPage(meta.page);
      setLastPage(meta.lastPage);
      setTotal(meta.total);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load withdrawals.");
      setWithdrawals([]);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  const fetchPendingCount = useCallback(async () => {
    try {
      const res = await api.get("/admin/withdrawals/pending-count");
      setPendingCount(res.data?.count ?? 0);
    } catch {
      setPendingCount(0);
    }
  }, []);

  useEffect(() => {
    fetchWithdrawals(page, filter);
  }, [fetchWithdrawals, page, filter]);

  useEffect(() => {
    fetchPendingCount();
  }, [fetchPendingCount]);

  const refreshAll = async () => {
    await Promise.all([fetchWithdrawals(page, filter), fetchPendingCount()]);
    showToast("Withdrawal list refreshed.");
  };

  const getWithdrawalDetails = (withdrawal) => {
    const bank = withdrawal.bank_account ?? withdrawal.bankAccount;
    const user = withdrawal.user;
    const details = [
      { label: "Player", value: user?.name || "Unknown" },
      { label: "Amount", value: formatNaira(withdrawal.amount) },
      { label: "Bank", value: bank?.bank_name || "—" },
      { label: "Account name", value: bank?.account_name || "—" },
      { label: "Account number", value: bank?.account_number || "—" },
    ];

    if (withdrawal.failure_reason) {
      details.push({ label: "Last error", value: withdrawal.failure_reason });
    }

    return details;
  };

  const openRetryModal = (withdrawal) => {
    setConfirmModal({
      type: "retry",
      withdrawal,
      title: "Retry Paystack transfer",
      message:
        "This will queue another automatic payout to the player’s bank via Paystack.",
      confirmLabel: "Queue transfer",
      details: getWithdrawalDetails(withdrawal),
    });
  };

  const openRejectModal = (withdrawal) => {
    setConfirmModal({
      type: "reject",
      withdrawal,
      title: "Reject withdrawal",
      message: "Only use for pending requests. Locked funds return to the player wallet.",
      confirmLabel: "Yes, reject",
      details: getWithdrawalDetails(withdrawal),
    });
  };

  const closeConfirmModal = () => {
    if (pendingAction) return;
    setConfirmModal(null);
  };

  const submitConfirmAction = async () => {
    if (!confirmModal?.withdrawal) return;

    const { type, withdrawal } = confirmModal;
    setPendingAction({ id: withdrawal.id, type });
    setError("");

    try {
      const endpoint =
        type === "retry"
          ? `/admin/withdrawals/${withdrawal.id}/retry`
          : `/admin/withdrawals/${withdrawal.id}/reject`;

      const res = await api.post(endpoint);
      showToast(res.data?.message || "Done.");
      setConfirmModal(null);
      await Promise.all([fetchWithdrawals(page, filter), fetchPendingCount()]);
    } catch (err) {
      showToast(err.response?.data?.message || "Action failed.", "error");
    } finally {
      setPendingAction(null);
    }
  };

  const filterLabel = FILTERS.find((f) => f.id === filter)?.label ?? filter;

  return (
    <AdminShell
      icon={WalletIcon}
      title="Withdrawals"
      description="Paystack sends player payouts after you approve transfers (SMS OTP). Processing means waiting on Paystack."
      actions={
        <button
          type="button"
          onClick={refreshAll}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-gray-200 dark:border-slate-600 hover:bg-gray-50 dark:hover:bg-slate-800 disabled:opacity-60 text-sm font-medium"
        >
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      }
    >
      <AdminHelpCallout>
        <ul className="list-disc pl-4 space-y-1.5">
          <li>
            Withdrawals <strong>lock</strong> funds (lower available balance) until paid or failed —
            not lost.
          </li>
          <li>
            <strong>Processing</strong> = Paystack transfer started. If you get an SMS/email{" "}
            <strong>transfer authentication code</strong>, open Paystack →{" "}
            <strong>Developers → Transfer approvals</strong> (or the link in the message) and
            approve within 30 minutes.
          </li>
          <li>
            After Paystack completes the transfer, status becomes <strong>Paid</strong> (webhook or
            refresh). The player&apos;s locked amount is then debited.
          </li>
          <li>Retry only <strong>pending</strong> or <strong>failed</strong>. Reject only pending.</li>
        </ul>
      </AdminHelpCallout>

      {error && (
        <div className="bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-200 p-3 rounded-lg mb-4 text-sm mt-4">
          {error}
        </div>
      )}

      <div className="flex flex-wrap gap-2 mb-6 mt-6">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setFilter(item.id);
              setPage(1);
            }}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition border ${
              filter === item.id
                ? "bg-indigo-600 text-white border-indigo-600"
                : "bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-600 text-gray-700 dark:text-slate-200 hover:bg-gray-50 dark:hover:bg-slate-700/50"
            }`}
          >
            {item.label}
            {item.id === "pending" && pendingCount > 0 && (
              <span className="ml-2 bg-yellow-200 dark:bg-yellow-800 text-yellow-900 dark:text-yellow-100 px-2 py-0.5 rounded-full text-xs">
                {pendingCount}
              </span>
            )}
          </button>
        ))}
      </div>

      {loading && withdrawals.length === 0 ? (
        <TableRowsSkeleton rows={6} />
      ) : withdrawals.length === 0 ? (
        <EmptyState
          icon={WalletIcon}
          title={filter === "all" ? "No withdrawal requests yet" : `No ${filterLabel.toLowerCase()} requests`}
          description={
            filter === "pending"
              ? "When players cash out, pending payouts will show up here for monitoring."
              : "Try another filter or refresh after new player activity."
          }
          actionLabel={filter !== "all" ? "Show all requests" : undefined}
          onAction={filter !== "all" ? () => { setFilter("all"); setPage(1); } : undefined}
        />
      ) : (
        <>
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow overflow-hidden border border-gray-100 dark:border-slate-700">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-100 dark:bg-slate-700/80">
                  <tr>
                    <th className="text-left p-4 font-semibold text-gray-700 dark:text-slate-200">Player</th>
                    <th className="text-left p-4 font-semibold text-gray-700 dark:text-slate-200">Bank details</th>
                    <th className="text-left p-4 font-semibold text-gray-700 dark:text-slate-200">Amount</th>
                    <th className="text-left p-4 font-semibold text-gray-700 dark:text-slate-200">Status</th>
                    <th className="text-left p-4 font-semibold text-gray-700 dark:text-slate-200">Requested</th>
                    <th className="text-left p-4 font-semibold text-gray-700 dark:text-slate-200">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {withdrawals.map((withdrawal) => {
                    const bank = withdrawal.bank_account ?? withdrawal.bankAccount;
                    const user = withdrawal.user;
                    const canRetry = ["pending", "failed"].includes(withdrawal.status);
                    const canReject = withdrawal.status === "pending";
                    const busy = pendingAction?.id === withdrawal.id;

                    return (
                      <tr
                        key={withdrawal.id}
                        className="border-t border-gray-100 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-700/40"
                      >
                        <td className="p-4">
                          <p className="font-medium text-gray-900 dark:text-white">{user?.name || "Unknown"}</p>
                          <p className="text-gray-500 dark:text-slate-400">{user?.email}</p>
                        </td>
                        <td className="p-4">
                          {bank ? (
                            <>
                              <p className="font-medium">{bank.bank_name}</p>
                              <p className="text-gray-600 dark:text-slate-300">{bank.account_name}</p>
                              <p className="text-gray-500 dark:text-slate-400">{bank.account_number}</p>
                            </>
                          ) : (
                            <span className="text-gray-400">No bank account</span>
                          )}
                        </td>
                        <td className="p-4 font-semibold">{formatNaira(withdrawal.amount)}</td>
                        <td className="p-4">
                          <span
                            className={`px-3 py-1 rounded-full text-sm font-medium capitalize ${statusBadgeClass(
                              withdrawal.status,
                            )}`}
                          >
                            {withdrawal.status}
                          </span>
                          {withdrawal.status === "processing" && (
                            <p className="text-xs text-blue-700 dark:text-blue-300 mt-1 max-w-xs">
                              Awaiting Paystack approval (check SMS OTP if sent).
                            </p>
                          )}
                          {withdrawal.failure_reason && (
                            <p className="text-xs text-red-600 dark:text-red-400 mt-1 max-w-xs">
                              {withdrawal.failure_reason}
                            </p>
                          )}
                        </td>
                        <td className="p-4 text-gray-500 dark:text-slate-400">
                          {new Date(withdrawal.created_at).toLocaleString()}
                        </td>
                        <td className="p-4">
                          <div className="flex flex-wrap gap-2">
                            {canRetry && (
                              <button
                                type="button"
                                onClick={() => openRetryModal(withdrawal)}
                                disabled={busy}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-sm hover:bg-indigo-700 disabled:opacity-60"
                              >
                                {busy && pendingAction?.type === "retry" && (
                                  <LoaderCircle className="animate-spin" size={14} />
                                )}
                                Retry
                              </button>
                            )}
                            {canReject && (
                              <button
                                type="button"
                                onClick={() => openRejectModal(withdrawal)}
                                disabled={busy}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 text-white text-sm hover:bg-red-700 disabled:opacity-60"
                              >
                                {busy && pendingAction?.type === "reject" && (
                                  <LoaderCircle className="animate-spin" size={14} />
                                )}
                                Reject
                              </button>
                            )}
                            {!canRetry && !canReject && (
                              <span className="text-sm text-gray-400">—</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          <PaginationBar
            page={page}
            lastPage={lastPage}
            total={total}
            itemLabel="requests"
            loading={loading}
            onPageChange={setPage}
          />
        </>
      )}

      <ConfirmModal
        open={Boolean(confirmModal)}
        title={confirmModal?.title}
        message={confirmModal?.message}
        details={confirmModal?.details}
        confirmLabel={confirmModal?.confirmLabel}
        variant={confirmModal?.type === "reject" ? "reject" : "approve"}
        loading={Boolean(pendingAction)}
        onConfirm={submitConfirmAction}
        onCancel={closeConfirmModal}
      />
    </AdminShell>
  );
}
