import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { LoaderCircle, Plus, User, Wallet } from "lucide-react";
import api from "../api/axios";
import Loader from "../components/Loader";
import ConfirmModal from "../components/ConfirmModal";
import BankSearchSelect from "../components/BankSearchSelect";
import HubBankAccountCard from "../components/hub/HubBankAccountCard";
import { getUser, isAdmin } from "../utils/gameConstants";
import { useToast } from "../context/ToastContext";
import {
  BankNameMatchCallout,
  BankNameMismatchAlert,
} from "../components/hub/BankNameMatchCallout";
import {
  bankAccountErrorMessage,
  isBankNameMismatchError,
} from "../utils/bankAccountErrors";
import "../styles/hubShell.css";

export default function BankAccounts() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [accounts, setAccounts] = useState([]);
  const [banks, setBanks] = useState([]);
  const [banksLoading, setBanksLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    bank_code: "",
    bank_name: "",
    account_number: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const [accountToDelete, setAccountToDelete] = useState(null);
  const [bankListGateway, setBankListGateway] = useState("paystack");
  const [verifyGateway, setVerifyGateway] = useState("paystack");
  const [profileName, setProfileName] = useState(() => getUser()?.name ?? "");
  const [nameMismatchError, setNameMismatchError] = useState("");

  const verifyLabel = verifyGateway === "palmpay" ? "PalmPay" : "Paystack";

  const fetchAccounts = async () => {
    try {
      const res = await api.get("/bank-accounts");
      setAccounts(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchBanks = async (gateway = bankListGateway) => {
    setBanksLoading(true);
    try {
      const path = gateway === "palmpay" ? "/palmpay/banks" : "/paystack/banks";
      const res = await api.get(path);
      setBanks(res.data.banks ?? []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Could not load bank list. Check payment settings or try again.",
      );
    } finally {
      setBanksLoading(false);
    }
  };

  const fetchPaymentConfig = async () => {
    try {
      const res = await api.get("/payments/config");
      setBankListGateway(res.data?.banks?.gateway || "paystack");
      setVerifyGateway(res.data?.banks?.verification_gateway || res.data?.banks?.gateway || "paystack");
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchAccounts();
    fetchPaymentConfig();
    api
      .get("/profile")
      .then((res) => setProfileName(res.data.name ?? ""))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (showForm && banks.length === 0 && !banksLoading) {
      fetchBanks(bankListGateway);
    }
  }, [showForm, bankListGateway]);

  const openDeleteConfirm = (account) => {
    setError("");
    setSuccess("");
    setAccountToDelete(account);
  };

  const closeDeleteConfirm = () => {
    if (deletingId) return;
    setAccountToDelete(null);
  };

  const confirmDelete = async () => {
    if (!accountToDelete) return;

    setDeletingId(accountToDelete.id);
    setError("");
    setSuccess("");

    try {
      await api.delete(`/bank-accounts/${accountToDelete.id}`);
      showToast("Bank account removed.");
      setSuccess("Bank account removed.");
      setAccountToDelete(null);
      await fetchAccounts();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to remove account.");
      setAccountToDelete(null);
    } finally {
      setDeletingId(null);
    }
  };

  const handleBankPick = (bank) => {
    if (!bank) {
      setForm({ ...form, bank_code: "", bank_name: "" });
      return;
    }
    setForm({
      ...form,
      bank_code: bank.code,
      bank_name: bank.name ?? "",
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    setNameMismatchError("");
    setSuccess("");

    try {
      await api.post("/bank-accounts", form);
      const msg = `Bank account verified with ${verifyLabel} and saved.`;
      showToast(msg);
      setSuccess(msg);
      setForm({ bank_code: "", bank_name: "", account_number: "" });
      setShowForm(false);
      await fetchAccounts();
    } catch (err) {
      const msg = bankAccountErrorMessage(err);

      if (isBankNameMismatchError(err)) {
        const bankName = err.response?.data?.bank_account_name;
        const enriched =
          bankName && !msg.includes(bankName)
            ? `${msg} Bank records show: "${bankName}".`
            : msg;
        setNameMismatchError(enriched);
        setError("");
      } else {
        setNameMismatchError("");
        setError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <Loader text="Loading bank accounts..." />;
  }

  const adminUser = isAdmin();

  return (
    <div className="games-hub">
      {success && (
        <div className="px-4 pt-3">
          <div className="hub-alert-success">{success}</div>
        </div>
      )}

      <div className="hub-hero" style={{ paddingBottom: 16 }}>
        <p className="hub-hero-label">Payouts</p>
        <p className="text-xl font-bold">Bank accounts</p>
        <p className="hub-hero-sub text-sm mt-1">
          {accounts.length === 0
            ? "Add a verified account to withdraw winnings."
            : `${accounts.length} saved account${accounts.length === 1 ? "" : "s"} · ${verifyLabel} verification`}
        </p>
      </div>

      {!adminUser && (
        <div className="hub-quick-row">
          <button
            type="button"
            className="hub-quick-btn"
            onClick={() => {
              setShowForm(true);
              setError("");
              setNameMismatchError("");
            }}
          >
            <span className="hub-quick-icon">
              <Plus size={22} />
            </span>
            Add account
          </button>
          <Link to="/wallet" className="hub-quick-btn">
            <span className="hub-quick-icon">
              <Wallet size={22} />
            </span>
            Wallet
          </Link>
          <Link to="/profile" className="hub-quick-btn">
            <span className="hub-quick-icon">
              <User size={22} />
            </span>
            Profile
          </Link>
        </div>
      )}

      <div className="games-hub-list">
        {adminUser && (
          <div className="hub-alert-error" style={{ color: "#92400e", background: "#fef3c7" }}>
            Admin accounts cannot add bank accounts or withdraw funds.
          </div>
        )}

        {!adminUser && (
          <>
            <BankNameMatchCallout profileName={profileName} className="mb-3" />
            <p className="hub-inline-note">
              {bankListGateway === "palmpay"
                ? "Choose your bank from PalmPay’s list (for payouts). We verify the account name with Paystack."
                : `We verify your account with ${verifyLabel}. Withdrawals are sent automatically to a saved account.`}
            </p>
          </>
        )}

        {nameMismatchError && !showForm && (
          <BankNameMismatchAlert
            message={nameMismatchError}
            onDismiss={() => navigate("/profile", { state: { focusName: true } })}
          />
        )}

        {error && !showForm && !nameMismatchError && (
          <div className="hub-alert-error">{error}</div>
        )}

        {accounts.length === 0 ? (
          <div className="games-hub-empty">
            <p>No bank accounts yet.</p>
            {!adminUser && (
              <button
                type="button"
                className="games-hub-empty-cta"
                onClick={() => setShowForm(true)}
              >
                Add bank account
              </button>
            )}
          </div>
        ) : (
          accounts.map((acc) => (
            <HubBankAccountCard
              key={acc.id}
              bankName={acc.bank_name}
              accountName={acc.account_name}
              accountNumber={acc.account_number}
              verifiedAt={acc.verified_at}
              canRemove={!adminUser}
              removing={deletingId === acc.id}
              onRemove={() => openDeleteConfirm(acc)}
            />
          ))
        )}
      </div>

      {showForm && (
        <div
          className="hub-modal-overlay"
          onClick={() => setShowForm(false)}
          role="presentation"
        >
          <div
            className="hub-modal max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
          >
            <h2 className="text-xl font-bold mb-2">Add bank account</h2>
            <BankNameMatchCallout profileName={profileName} className="mb-3" />

            {nameMismatchError && (
              <BankNameMismatchAlert
                message={nameMismatchError}
                onDismiss={() => {
                  setShowForm(false);
                  navigate("/profile", { state: { focusName: true } });
                }}
              />
            )}

            {error && !nameMismatchError && <div className="hub-alert-error">{error}</div>}

            <form onSubmit={handleSubmit}>
              <BankSearchSelect
                banks={banks}
                value={form.bank_code}
                onChange={handleBankPick}
                loading={banksLoading}
                disabled={submitting}
              />

              <label className="hub-field-label" htmlFor="account-number">
                Account number
              </label>
              <input
                id="account-number"
                type="text"
                inputMode="numeric"
                placeholder="10 digits"
                value={form.account_number}
                onChange={(e) =>
                  setForm({ ...form, account_number: e.target.value.replace(/\D/g, "") })
                }
                maxLength={10}
                required
              />

              <div className="flex flex-col gap-2 mt-2">
                <button
                  type="button"
                  className="hub-btn-secondary"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !form.bank_code}
                  className="hub-btn-primary flex items-center justify-center gap-2"
                >
                  {submitting && <LoaderCircle className="animate-spin" size={18} />}
                  Verify & save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(accountToDelete)}
        title="Remove bank account?"
        message="This account will be removed from your withdrawal options. You can add it again later if needed."
        details={
          accountToDelete
            ? [
                { label: "Bank", value: accountToDelete.bank_name },
                { label: "Name", value: accountToDelete.account_name },
                { label: "Number", value: accountToDelete.account_number },
              ]
            : []
        }
        confirmLabel="Remove"
        cancelLabel="Keep account"
        variant="reject"
        loading={Boolean(deletingId)}
        onConfirm={confirmDelete}
        onCancel={closeDeleteConfirm}
      />
    </div>
  );
}
