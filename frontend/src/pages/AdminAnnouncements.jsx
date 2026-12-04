import { useCallback, useEffect, useState } from "react";
import { Calendar, LoaderCircle, Megaphone, Pencil, Trash2 } from "lucide-react";
import api from "../api/axios";
import PaginationBar, { parsePaginated } from "../components/PaginationBar";
import { useToast } from "../context/ToastContext";
import EmptyState from "../components/EmptyState";
import { TableRowsSkeleton } from "../components/Skeleton";
import AdminShell from "../components/AdminShell";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import {
  adminCardClass,
  adminInputClass,
  adminLabelClass,
  adminPrimaryBtn,
  adminSecondaryBtn,
} from "../components/admin/adminFormClasses";

const emptyForm = {
  title: "",
  body: "",
  tone: "info",
  is_active: true,
  starts_at: "",
  ends_at: "",
};

const TONES = [
  {
    id: "info",
    label: "Info",
    border: "#6366f1",
    preview: "bg-indigo-600 text-white",
    badge: "bg-indigo-100 text-indigo-800",
  },
  {
    id: "success",
    label: "Success",
    border: "#059669",
    preview: "bg-emerald-600 text-white",
    badge: "bg-emerald-100 text-emerald-800",
  },
  {
    id: "warning",
    label: "Warning",
    border: "#d97706",
    preview: "bg-amber-500 text-amber-950",
    badge: "bg-amber-100 text-amber-900",
  },
];

function toneMeta(tone) {
  return TONES.find((t) => t.id === tone) || TONES[0];
}

function AnnouncementPreview({ title, body, tone }) {
  const meta = toneMeta(tone);
  return (
    <div>
      <p className={adminLabelClass}>Player preview</p>
      <div className={`admin-announce-preview ${meta.preview}`}>
        <p className="font-bold text-sm">{title || "Announcement title"}</p>
        <p className="mt-1 opacity-95 text-sm">{body || "Your message appears here for all logged-in players."}</p>
      </div>
    </div>
  );
}

export default function AdminAnnouncements() {
  useDocumentTitle("Announcements");
  const { showToast } = useToast();
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  const fetchRows = useCallback(async (pageNum = 1) => {
    try {
      setLoading(true);
      setError("");
      const res = await api.get("/admin/announcements", { params: { page: pageNum } });
      const { rows: data, meta } = parsePaginated(res.data);
      setRows(data);
      setPage(meta.page);
      setLastPage(meta.lastPage);
      setTotal(meta.total);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load announcements.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRows(page);
  }, [fetchRows, page]);

  const startEdit = (item) => {
    setEditingId(item.id);
    setForm({
      title: item.title,
      body: item.body,
      tone: item.tone || "info",
      is_active: Boolean(item.is_active),
      starts_at: item.starts_at ? item.starts_at.slice(0, 16) : "",
      ends_at: item.ends_at ? item.ends_at.slice(0, 16) : "",
    });
    setError("");
    document.getElementById("announcement-composer")?.scrollIntoView({ behavior: "smooth" });
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(emptyForm);
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");

    const payload = {
      ...form,
      starts_at: form.starts_at || null,
      ends_at: form.ends_at || null,
    };

    try {
      if (editingId) {
        await api.put(`/admin/announcements/${editingId}`, payload);
        showToast("Announcement updated.");
      } else {
        await api.post("/admin/announcements", payload);
        showToast("Announcement published.");
      }
      resetForm();
      await fetchRows(page);
    } catch (err) {
      showToast(err.response?.data?.message || "Save failed.", "error");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id) => {
    if (!window.confirm("Delete this announcement?")) return;
    try {
      await api.delete(`/admin/announcements/${id}`);
      showToast("Announcement deleted.");
      if (editingId === id) resetForm();
      await fetchRows(page);
    } catch (err) {
      showToast(err.response?.data?.message || "Delete failed.", "error");
    }
  };

  return (
    <AdminShell
      icon={Megaphone}
      title="Announcements"
      description="Banner messages for logged-in players. They can dismiss each one; publishing a new banner shows it again."
      maxWidth="max-w-4xl"
    >
      {error && (
        <div className="bg-red-50 text-red-800 border border-red-100 p-3 rounded-xl mb-4 text-sm">
          {error}
        </div>
      )}

      <div className="grid lg:grid-cols-5 gap-6 mb-8">
        <form
          id="announcement-composer"
          onSubmit={submit}
          className={`${adminCardClass} lg:col-span-3 space-y-4`}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-bold text-gray-900 dark:text-white">
              {editingId ? "Edit announcement" : "Compose"}
            </h2>
            {editingId && (
              <span className="text-xs font-medium text-violet-700 bg-violet-50 px-2 py-1 rounded-full">
                Editing #{editingId}
              </span>
            )}
          </div>

          <div>
            <label className={adminLabelClass} htmlFor="ann-title">
              Title
            </label>
            <input
              id="ann-title"
              className={adminInputClass}
              placeholder="e.g. Scheduled maintenance tonight"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
            />
          </div>

          <div>
            <label className={adminLabelClass} htmlFor="ann-body">
              Message
            </label>
            <textarea
              id="ann-body"
              className={`${adminInputClass} min-h-[108px] resize-y`}
              placeholder="What should players know?"
              value={form.body}
              onChange={(e) => setForm({ ...form, body: e.target.value })}
              required
            />
          </div>

          <div>
            <span className={adminLabelClass}>Tone</span>
            <div className="flex gap-2">
              {TONES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className="admin-tone-option"
                  data-active={form.tone === t.id}
                  style={{ "--tone-border": t.border }}
                  onClick={() => setForm({ ...form, tone: t.id })}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-3 p-3 rounded-xl bg-gray-50 dark:bg-slate-800/80 cursor-pointer">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
              className="rounded border-gray-300 text-violet-600 focus:ring-violet-500"
            />
            <span className="text-sm">
              <span className="font-medium text-gray-900 dark:text-white">Active</span>
              <span className="block text-xs text-gray-500">Visible when schedule allows</span>
            </span>
          </label>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className={adminLabelClass} htmlFor="ann-start">
                Starts (optional)
              </label>
              <input
                id="ann-start"
                type="datetime-local"
                className={adminInputClass}
                value={form.starts_at}
                onChange={(e) => setForm({ ...form, starts_at: e.target.value })}
              />
            </div>
            <div>
              <label className={adminLabelClass} htmlFor="ann-end">
                Ends (optional)
              </label>
              <input
                id="ann-end"
                type="datetime-local"
                className={adminInputClass}
                value={form.ends_at}
                onChange={(e) => setForm({ ...form, ends_at: e.target.value })}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button type="submit" disabled={saving} className={adminPrimaryBtn}>
              {saving && <LoaderCircle className="animate-spin" size={16} />}
              {editingId ? "Save changes" : "Publish"}
            </button>
            {editingId && (
              <button type="button" onClick={resetForm} className={adminSecondaryBtn}>
                Cancel edit
              </button>
            )}
          </div>
        </form>

        <div className={`${adminCardClass} lg:col-span-2 lg:sticky lg:top-4 lg:self-start`}>
          <AnnouncementPreview title={form.title} body={form.body} tone={form.tone} />
          <p className="text-xs text-gray-400 mt-4 leading-relaxed">
            Players see this at the top of the app after login until they dismiss it.
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="font-bold text-gray-900 dark:text-white">Published</h2>
        {total > 0 && (
          <span className="text-xs text-gray-500 bg-gray-100 dark:bg-slate-800 px-2.5 py-1 rounded-full">
            {total} total
          </span>
        )}
      </div>

      {loading && rows.length === 0 ? (
        <TableRowsSkeleton rows={4} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="No announcements yet"
          description="Compose your first banner above — it goes live for players after you publish."
        />
      ) : (
        <div className="space-y-3">
          {rows.map((item) => {
            const meta = toneMeta(item.tone);
            return (
              <article
                key={item.id}
                className="admin-card overflow-hidden flex flex-col sm:flex-row"
              >
                <div
                  className={`w-full sm:w-1.5 shrink-0 ${meta.preview.split(" ")[0]}`}
                  aria-hidden
                />
                <div className="flex-1 p-4 sm:p-5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <h3 className="font-semibold text-gray-900 dark:text-white">{item.title}</h3>
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${meta.badge}`}>
                      {item.tone}
                    </span>
                    <span
                      className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                        item.is_active
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {item.is_active ? "Active" : "Inactive"}
                    </span>
                  </div>
                  <p className="text-sm text-gray-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                    {item.body}
                  </p>
                  {(item.starts_at || item.ends_at) && (
                    <p className="inline-flex items-center gap-1.5 text-xs text-gray-400 mt-3">
                      <Calendar size={13} />
                      {item.starts_at && new Date(item.starts_at).toLocaleString()}
                      {item.starts_at && item.ends_at && " → "}
                      {item.ends_at && new Date(item.ends_at).toLocaleString()}
                    </p>
                  )}
                </div>
                <div className="flex sm:flex-col gap-2 p-4 sm:p-5 sm:border-l border-gray-100 dark:border-slate-700 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEdit(item)}
                    className={`${adminSecondaryBtn} w-full sm:w-auto`}
                  >
                    <Pencil size={15} />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(item.id)}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 text-red-700 px-4 py-2.5 text-sm font-medium hover:bg-red-50 w-full sm:w-auto"
                  >
                    <Trash2 size={15} />
                    Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <PaginationBar
        page={page}
        lastPage={lastPage}
        total={total}
        itemLabel="announcements"
        loading={loading}
        onPageChange={setPage}
      />
    </AdminShell>
  );
}
