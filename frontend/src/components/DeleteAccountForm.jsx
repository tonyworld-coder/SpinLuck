import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { LoaderCircle } from "lucide-react";
import api from "../api/axios";
import ConfirmModal from "./ConfirmModal";
import { formatNaira } from "../utils/gameConstants";
import { clearSessionUserUxTracking } from "../utils/sessionUx";
import { setLoginFlashMessage } from "../utils/loginFlash";

/**
 * Shared delete-account flow (works without verified email).
 * @param {{ embedded?: boolean, onCancel?: () => void }} props
 */
export default function DeleteAccountForm({ embedded = false, onCancel }) {
  const navigate = useNavigate();
  const [availableBalance, setAvailableBalance] = useState(0);
  const [loading, setLoading] = useState(true);
  const [password, setPassword] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [forfeit, setForfeit] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  useEffect(() => {
    api
      .get("/profile/deletion-preview")
      .then((res) => {
        setAvailableBalance(Number(res.data.available_balance ?? 0));
      })
      .catch((err) => {
        setError(err.response?.data?.message || "Could not load account details.");
      })
      .finally(() => setLoading(false));
  }, []);

  const needsForfeit = availableBalance > 0;

  const openConfirm = (e) => {
    e.preventDefault();
    setError("");

    if (confirmText !== "DELETE") {
      setError("Type DELETE in the confirmation box.");
      return;
    }

    if (needsForfeit && !forfeit) {
      setError("Confirm that you forfeit remaining wallet balance, or withdraw it first.");
      return;
    }

    setShowConfirm(true);
  };

  const performDelete = async () => {
    setSubmitting(true);
    setError("");

    try {
      await api.post("/profile/delete-account", {
        password,
        confirm: "DELETE",
        acknowledge_forfeit_balance: forfeit,
      });

      localStorage.removeItem("token");
      localStorage.removeItem("user");
      clearSessionUserUxTracking();
      setLoginFlashMessage("Your account has been deleted.");
      navigate("/login", { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || "Could not delete account.");
      setShowConfirm(false);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div
        className={`flex flex-col items-center py-4 text-gray-500 text-sm ${
          embedded ? "border-t border-gray-200 dark:border-slate-700 mt-4" : "py-6"
        }`}
      >
        <LoaderCircle className="animate-spin text-indigo-600 mb-2" size={24} />
        Loading…
      </div>
    );
  }

  return (
    <>
      <div
        className={
          embedded
            ? "border-t border-gray-200 dark:border-slate-700 mt-4 pt-4 text-left"
            : ""
        }
      >
        {embedded && (
          <p className="text-sm font-semibold text-gray-800 dark:text-slate-200 mb-1">
            Delete this account
          </p>
        )}
        {embedded && (
          <p className="text-xs text-gray-500 dark:text-slate-400 mb-3">
            Permanent. You can register again later with a different email if you want.
          </p>
        )}

        <form onSubmit={openConfirm} className="space-y-3">
          {availableBalance > 0 && (
            <div className="bg-amber-50 border border-amber-200 text-amber-900 text-sm p-3 rounded-xl">
              Balance: <strong>{formatNaira(availableBalance)}</strong>. Check below to forfeit, or
              verify email and withdraw first.
            </div>
          )}

          {needsForfeit && (
            <label className="flex items-start gap-2 text-sm text-gray-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={forfeit}
                onChange={(e) => setForfeit(e.target.checked)}
                className="mt-1"
              />
              I forfeit any remaining wallet balance.
            </label>
          )}

          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full border rounded-lg p-3 text-sm dark:bg-slate-900 dark:border-slate-600"
            placeholder="Your password"
            required
            autoComplete="current-password"
          />

          <div>
            <label className="block text-xs text-gray-600 dark:text-slate-400 mb-1">
              Type <strong>DELETE</strong> to confirm
            </label>
            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              className="w-full border rounded-lg p-3 font-mono text-sm dark:bg-slate-900 dark:border-slate-600"
              placeholder="DELETE"
              required
            />
          </div>

          {error && (
            <div className="bg-red-100 text-red-700 text-sm p-3 rounded-lg">{error}</div>
          )}

          <button
            type="submit"
            className="w-full bg-red-600 text-white py-3 rounded-xl font-semibold hover:bg-red-700 text-sm"
          >
            Delete my account permanently
          </button>

          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="w-full text-sm text-gray-500 hover:text-gray-800 dark:text-slate-400 py-2"
            >
              Cancel
            </button>
          )}
        </form>
      </div>

      <ConfirmModal
        open={showConfirm}
        title="Delete account permanently?"
        message="This cannot be undone. You will be logged out immediately."
        confirmLabel="Yes, delete my account"
        cancelLabel="Back"
        variant="reject"
        loading={submitting}
        onConfirm={performDelete}
        onCancel={() => !submitting && setShowConfirm(false)}
      />
    </>
  );
}
