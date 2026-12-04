import { useEffect, useState } from "react";
import { Check, Eye, EyeOff, LoaderCircle, Swords } from "lucide-react";
import api from "../api/axios";
import { formatNaira } from "../utils/gameConstants";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useToast } from "../context/ToastContext";
import AdminShell from "../components/AdminShell";
import AdminToggle from "../components/admin/AdminToggle";
import { SkeletonLine } from "../components/Skeleton";
import {
  adminCardClass,
  adminPrimaryBtn,
} from "../components/admin/adminFormClasses";

const STAKE_OPTIONS = [100, 200, 500, 1000, 2000, 3000, 5000, 7000, 10000];

function SettingsSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <SkeletonLine className="h-28 w-full rounded-2xl" />
      <SkeletonLine className="h-48 w-full rounded-2xl" />
    </div>
  );
}

export default function AdminTwoManSpin() {
  useDocumentTitle("2-Players Game settings");
  const { showToast } = useToast();
  const [visible, setVisible] = useState(true);
  const [stakes, setStakes] = useState([100]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get("/admin/duel-settings");
        setVisible(Boolean(res.data?.visible));
        setStakes(
          Array.isArray(res.data?.stakes) && res.data.stakes.length
            ? res.data.stakes.map(Number)
            : [100],
        );
      } catch (err) {
        showToast(err.response?.data?.message || "Could not load settings.", "error");
      } finally {
        setLoading(false);
      }
    })();
  }, [showToast]);

  const toggleStake = (value) => {
    setStakes((current) => {
      const set = new Set(current.map(Number));
      if (set.has(value)) {
        set.delete(value);
      } else {
        set.add(value);
      }
      const next = STAKE_OPTIONS.filter((option) => set.has(option));
      return next.length ? next : [100];
    });
  };

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);

    try {
      const res = await api.put("/admin/duel-settings", { visible, stakes });
      showToast(res.data?.message || "Settings saved.");
      setVisible(Boolean(res.data?.visible));
      setStakes(Array.isArray(res.data?.stakes) ? res.data.stakes.map(Number) : [100]);
    } catch (err) {
      showToast(err.response?.data?.message || "Could not save settings.", "error");
    } finally {
      setSaving(false);
    }
  };

  const stakeMode =
    stakes.length === 1 ? "Fixed stake on the player page" : "Stake picker on the player page";

  return (
    <AdminShell
      icon={Swords}
      title="2-Players Game"
      description="Turn matchmaking on or off and choose which stakes players can join."
      maxWidth="max-w-2xl"
    >
      {loading ? (
        <SettingsSkeleton />
      ) : (
        <form onSubmit={save} className="space-y-5">
          <div
            className={`rounded-2xl p-5 sm:p-6 text-white shadow-lg ${
              visible ? "admin-duel-status-on" : "admin-duel-status-off"
            }`}
          >
            <div className="flex items-start gap-3">
              {visible ? (
                <Eye className="shrink-0 mt-0.5" size={22} />
              ) : (
                <EyeOff className="shrink-0 mt-0.5" size={22} />
              )}
              <div>
                <p className="text-lg font-bold">{visible ? "Live for players" : "Hidden from players"}</p>
                <p className="text-sm text-white/85 mt-1 leading-relaxed">
                  {visible
                    ? "Duels match continuously — no manual game creation needed."
                    : "The mode is off in navigation and lobby promos. Active duels are not deleted."}
                </p>
              </div>
            </div>
          </div>

          <div className={`${adminCardClass} space-y-6`}>
            <AdminToggle
              id="duel-visible"
              checked={visible}
              onChange={setVisible}
              label="Show 2-Players Game"
              description="When on, players can find and join duels from the app."
            />

            <div className="border-t border-gray-100 dark:border-slate-700 pt-6">
              <p className="font-semibold text-gray-900 dark:text-white">Allowed stakes</p>
              <p className="text-xs text-gray-500 dark:text-slate-400 mt-1 mb-4">
                Tap to toggle. At least one stake must stay selected. {stakeMode}.
              </p>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {STAKE_OPTIONS.map((value) => {
                  const active = stakes.includes(value);
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => toggleStake(value)}
                      className={`relative rounded-xl px-2 py-3 text-sm font-bold border-2 transition ${
                        active
                          ? "border-violet-600 bg-violet-50 text-violet-900 dark:bg-violet-950 dark:text-violet-100"
                          : "border-gray-200 dark:border-slate-600 text-gray-600 dark:text-slate-300 hover:border-violet-300"
                      }`}
                    >
                      {active && (
                        <Check
                          size={14}
                          className="absolute top-1.5 right-1.5 text-violet-600"
                          aria-hidden
                        />
                      )}
                      {formatNaira(value)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl bg-gray-50 dark:bg-slate-800/80 p-4 border border-gray-100 dark:border-slate-700">
              <p className="text-xs font-semibold uppercase text-gray-400 mb-2">Player view</p>
              <p className="text-sm text-gray-700 dark:text-slate-200">
                {visible ? (
                  <>
                    Stakes offered:{" "}
                    <strong>{stakes.map((s) => formatNaira(s)).join(", ")}</strong>
                  </>
                ) : (
                  "2-Players Game will not appear until you turn visibility on."
                )}
              </p>
              <p className="text-xs text-gray-500 dark:text-slate-400 mt-2">
                Each new lobby gets its own contrasting color pair (assigned on the server and
                locked for both players through the spin).
              </p>
            </div>

            <button type="submit" disabled={saving} className={`${adminPrimaryBtn} w-full sm:w-auto`}>
              {saving && <LoaderCircle className="animate-spin" size={18} />}
              {saving ? "Saving…" : "Save settings"}
            </button>
          </div>
        </form>
      )}
    </AdminShell>
  );
}
