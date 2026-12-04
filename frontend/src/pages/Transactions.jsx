import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/axios";
import PaginationBar, { parsePaginated } from "../components/PaginationBar";
import HubLedgerCard from "../components/hub/HubLedgerCard";
import { TableRowsSkeleton } from "../components/Skeleton";
import { formatTxType } from "../utils/hubLedger";
import "../styles/hubShell.css";

const PER_PAGE = 20;

const CATEGORIES = [
  { id: "all", label: "All" },
  { id: "money_in", label: "Money in" },
  { id: "money_out", label: "Money out" },
  { id: "gaming", label: "Gaming" },
];

export default function Transactions() {
  const [transactions, setTransactions] = useState([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [category, setCategory] = useState("all");
  const [pendingOnly, setPendingOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchTransactions = async (pageNum = 1, cat = category, pending = pendingOnly) => {
    setLoading(true);
    setError("");

    try {
      const params = { page: pageNum, per_page: PER_PAGE };

      if (cat !== "all") {
        params.category = cat;
      }

      if (pending) {
        params.pending_only = "1";
      }

      const res = await api.get("/transactions", { params });
      const { rows, meta } = parsePaginated(res.data);

      setTransactions(rows);
      setPage(meta.page);
      setLastPage(meta.lastPage);
      setTotal(meta.total);
    } catch (err) {
      console.error(err);
      setError(
        err.response?.data?.message ||
          "Could not load transactions. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPage(1);
    fetchTransactions(1, category, pendingOnly);
  }, [category, pendingOnly]);

  const handlePageChange = (nextPage) => {
    fetchTransactions(nextPage, category, pendingOnly);
  };

  return (
    <div className="games-hub">
      <div className="hub-hero" style={{ paddingBottom: 16 }}>
        <p className="hub-hero-label">Activity</p>
        <p className="text-xl font-bold">Transactions</p>
        <p className="hub-hero-sub text-sm mt-1">
          Full ledger — deposits, withdrawals, game stakes, and payouts.
        </p>
        <Link to="/wallet" className="text-sm underline mt-2 inline-block opacity-90">
          Wallet →
        </Link>
      </div>

      <div className="games-hub-toolbar">
        <div className="games-hub-pills">
          {CATEGORIES.map((pill) => (
            <button
              key={pill.id}
              type="button"
              className={`games-hub-pill ${category === pill.id ? "active" : ""}`}
              onClick={() => setCategory(pill.id)}
            >
              {pill.label}
            </button>
          ))}
        </div>
        <div className="games-hub-wins-toggle">
          <span>Pending only</span>
          <button
            type="button"
            className={`games-hub-switch ${pendingOnly ? "on" : ""}`}
            aria-pressed={pendingOnly}
            aria-label="Show pending only"
            onClick={() => setPendingOnly((v) => !v)}
          />
        </div>
      </div>

      <div className="games-hub-list">
        {loading && transactions.length === 0 && !error ? (
          <TableRowsSkeleton rows={6} />
        ) : error && transactions.length === 0 ? (
          <div className="games-hub-empty">
            <p>{error}</p>
            <button
              type="button"
              className="games-hub-empty-cta"
              onClick={() => fetchTransactions(page, category, pendingOnly)}
            >
              Retry
            </button>
          </div>
        ) : transactions.length === 0 ? (
          <div className="games-hub-empty">
            <p>No transactions match this filter.</p>
            <Link to="/wallet" className="games-hub-empty-cta">
              Fund wallet
            </Link>
          </div>
        ) : (
          <>
            {total > 0 && (
              <p className="text-xs mb-3" style={{ color: "var(--gh-muted)" }}>
                {total} record{total === 1 ? "" : "s"}
              </p>
            )}
            {transactions.map((tx) => (
              <HubLedgerCard
                key={tx.id}
                title={formatTxType(tx.type)}
                amount={tx.amount}
                type={tx.type}
                status={tx.status}
                description={tx.description}
                reference={tx.reference}
                createdAt={tx.created_at}
              />
            ))}
            <PaginationBar
              page={page}
              lastPage={lastPage}
              total={total}
              itemLabel="transactions"
              loading={loading}
              onPageChange={handlePageChange}
            />
          </>
        )}
      </div>
    </div>
  );
}
