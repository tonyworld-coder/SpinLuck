import { useCallback, useEffect, useState } from "react";
import { LoaderCircle, Search, ShieldAlert, UserMinus, UserPlus, Wrench } from "lucide-react";
import api from "../api/axios";
import AdminShell from "../components/AdminShell";
import ConfirmModal from "../components/ConfirmModal";
import { useToast } from "../context/ToastContext";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import {
  adminCardClass,
  adminInputClass,
  adminLabelClass,
  adminPrimaryBtn,
  adminSecondaryBtn,
} from "../components/admin/adminFormClasses";

export default function AdminMaintenance() {
  useDocumentTitle("Maintenance");
  const { showToast } = useToast();
  const [enabled, setEnabled] = useState(false);
  const [message, setMessage] = useState("");
  const [testers, setTesters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [searchQ, setSearchQ] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState([]);
  const [confirmOff, setConfirmOff] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/admin/maintenance");
      setEnabled(Boolean(res.data.enabled));
      setMessage(res.data.message || "");
      setTesters(res.data.testers || []);
    } catch (err) {
      showToast(err.response?.data?.message || "Could not load maintenance settings.", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const saveSettings = async (nextEnabled, nextMessage = message) => {
    setSaving(true);
    try {
      const res = await api.put("/admin/maintenance", {
        enabled: nextEnabled,
        message: nextMessage,
      });
      setEnabled(Boolean(res.data.enabled));
      setMessage(res.data.message_text || nextMessage);
      setTesters(res.data.testers || []);
      showToast(res.data.message || "Saved.", "success");
    } catch (err) {
      showToast(err.response?.data?.message || "Could not save.", "error");
    } finally {
      setSaving(false);
      setConfirmOff(false);
    }
  };

  const handleToggle = () => {
    if (enabled) {
      setConfirmOff(true);
      return;
    }
    saveSettings(true);
  };

  const runSearch = async (e) => {
    e?.preventDefault();
    const q = searchQ.trim();
    if (q.length < 2) {
      setResults([]);
      return;
    }
    setSearching(true);
    try {
      const res = await api.get("/admin/maintenance/search", { params: { q } });
      const rows = (res.data.results || []).filter((row) => !row.on_allowlist);
      setResults(rows);
      setSearchQ("");
    } catch (err) {
      showToast(err.response?.data?.message || "Search failed.", "error");
    } finally {
      setSearching(false);
    }
  };

  const grant = async (userId) => {
    try {
      const res = await api.post("/admin/maintenance/testers", { user_id: userId });
      setTesters(res.data.testers || []);
      showToast(res.data.message || "Access granted.", "success");
      setResults((rows) => rows.filter((row) => row.id !== userId));
    } catch (err) {
      showToast(err.response?.data?.message || "Could not grant access.", "error");
    }
  };

  const revoke = async (userId) => {
    try {
      const res = await api.delete(`/admin/maintenance/testers/${userId}`);
      setTesters(res.data.testers || []);
      showToast(res.data.message || "Access removed.", "success");
    } catch (err) {
      showToast(err.response?.data?.message || "Could not remove access.", "error");
    }
  };

  return (
    <AdminShell
      title="Maintenance mode"
      description="Block players during upgrades. Grant trusted testers temporary access by email or phone — cleared automatically when maintenance is turned off."
      icon={Wrench}
    >
      <ConfirmModal
        open={confirmOff}
        title="Turn off maintenance?"
        message="All tester access will be cleared. They will need to be granted again next time maintenance is enabled."
        confirmLabel="Turn off"
        onConfirm={() => saveSettings(false)}
        onCancel={() => setConfirmOff(false)}
        loading={saving}
      />

      <div className={`${adminCardClass} space-y-6`}>
        {loading ? (
          <p className="text-sm text-gray-500 flex items-center gap-2">
            <LoaderCircle size={18} className="animate-spin" aria-hidden />
            Loading…
          </p>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-gray-900 dark:text-slate-50">App availability</p>
                <p className="text-xs text-gray-500 mt-1 max-w-lg">
                  When ON, only admins and listed testers can sign in and use the app. Everyone else
                  sees your maintenance message.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={enabled}
                disabled={saving}
                onClick={handleToggle}
                className={`relative inline-flex h-9 w-[4.5rem] shrink-0 rounded-full transition ${
                  enabled ? "bg-amber-500" : "bg-gray-300 dark:bg-slate-600"
                } ${saving ? "opacity-60" : ""}`}
              >
                <span
                  className={`absolute top-1 left-1 h-7 w-7 rounded-full bg-white shadow transition ${
                    enabled ? "translate-x-[2.25rem]" : ""
                  }`}
                />
                <span className="sr-only">{enabled ? "Maintenance on" : "Maintenance off"}</span>
              </button>
            </div>

            {enabled && (
              <p className="text-xs font-semibold text-amber-800 dark:text-amber-200 flex items-center gap-1.5">
                <ShieldAlert size={14} aria-hidden />
                Maintenance is active for players
              </p>
            )}

            <div>
              <label className={adminLabelClass} htmlFor="maint-message">
                Message for players
              </label>
              <textarea
                id="maint-message"
                rows={4}
                className={`${adminInputClass} mt-1`}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Explain briefly why the app is down and when you expect to be back."
              />
              <button
                type="button"
                className={`${adminSecondaryBtn} mt-2`}
                disabled={saving}
                onClick={() => saveSettings(enabled, message)}
              >
                Save message
              </button>
            </div>
          </>
        )}
      </div>

      <div className={`${adminCardClass} mt-6`}>
        <h2 className="font-bold text-gray-900 dark:text-slate-50 text-sm">Trusted testers</h2>
        <p className="text-xs text-gray-500 mt-1 mb-4">
          Search by email or phone. Access lasts only until maintenance is turned off.
        </p>

        <form onSubmit={runSearch} className="flex flex-wrap gap-2">
          <div className="hub-bank-search-wrap mb-0 min-w-[200px] flex-1">
            <Search size={16} className="hub-bank-search-icon" aria-hidden />
            <input
              type="search"
              className="hub-bank-search-input"
              placeholder="Email or phone number"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
            />
          </div>
          <button type="submit" className={adminPrimaryBtn} disabled={searching}>
            {searching ? "Searching…" : "Search"}
          </button>
        </form>

        {results.length > 0 && (
          <ul className="mt-4 space-y-2 border-t border-gray-100 dark:border-slate-700 pt-4">
            {results.map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gray-100 dark:border-slate-700 px-3 py-2 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-medium truncate">{row.name}</p>
                  <p className="text-xs text-gray-500 truncate">
                    {row.email}
                    {row.phone ? ` · ${row.phone}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  className={`${adminSecondaryBtn} text-xs inline-flex items-center gap-1`}
                  onClick={() => grant(row.id)}
                >
                  <UserPlus size={14} aria-hidden />
                  Grant access
                </button>
              </li>
            ))}
          </ul>
        )}

        <ul className="mt-6 space-y-2">
          {testers.length === 0 ? (
            <li className="text-xs text-gray-500 py-4 text-center border border-dashed rounded-xl">
              No testers granted yet.
            </li>
          ) : (
            testers.map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-violet-50/80 dark:bg-violet-950/30 border border-violet-100 dark:border-violet-900 px-3 py-2 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-medium truncate">{row.name}</p>
                  <p className="text-xs text-gray-600 dark:text-slate-300 truncate">
                    {row.email}
                    {row.phone ? ` · ${row.phone}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  className={`${adminSecondaryBtn} text-xs inline-flex items-center gap-1`}
                  onClick={() => revoke(row.id)}
                >
                  <UserMinus size={14} aria-hidden />
                  Remove
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </AdminShell>
  );
}
