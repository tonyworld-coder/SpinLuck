export default function PaginationBar({
  page,
  lastPage,
  total,
  onPageChange,
  loading = false,
  itemLabel = "items",
  compact = false,
}) {
  if (!lastPage || lastPage <= 1) {
    return null;
  }

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 ${
        compact ? "mt-4 pt-3 border-t border-gray-100 dark:border-slate-800" : "mt-6"
      }`}
    >
      <p className="text-sm text-gray-500 dark:text-slate-400">
        Page {page} of {lastPage}
        {total != null ? ` · ${total} ${itemLabel}` : ""}
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page <= 1 || loading}
          className="px-4 py-2 rounded-xl border border-gray-300 dark:border-slate-600 text-sm text-gray-800 dark:text-slate-200 disabled:opacity-50 hover:bg-gray-50 dark:hover:bg-slate-800"
        >
          Previous
        </button>
        <button
          type="button"
          onClick={() => onPageChange(Math.min(lastPage, page + 1))}
          disabled={page >= lastPage || loading}
          className="px-4 py-2 rounded-xl border border-gray-300 dark:border-slate-600 text-sm text-gray-800 dark:text-slate-200 disabled:opacity-50 hover:bg-gray-50 dark:hover:bg-slate-800"
        >
          Next
        </button>
      </div>
    </div>
  );
}

export function parsePaginated(payload) {
  const rows = Array.isArray(payload?.data) ? payload.data : [];

  return {
    rows,
    meta: {
      page: Number(payload?.current_page ?? 1),
      lastPage: Number(payload?.last_page ?? 1),
      total: Number(payload?.total ?? rows.length),
    },
  };
}
