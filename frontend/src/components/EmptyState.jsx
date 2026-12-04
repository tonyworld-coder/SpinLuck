import { Link } from "react-router-dom";

/**
 * Consistent empty / no-results state.
 */
export default function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  actionTo,
  onAction,
}) {
  return (
    <div className="text-center py-12 px-4 bg-white dark:bg-slate-800 rounded-2xl border border-gray-100 dark:border-slate-700">
      {Icon && (
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300 mb-4">
          <Icon size={28} aria-hidden />
        </div>
      )}
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{title}</h2>
      {description && (
        <p className="text-sm text-gray-500 dark:text-slate-400 mt-2 max-w-sm mx-auto">
          {description}
        </p>
      )}
      {actionLabel && actionTo && (
        <Link
          to={actionTo}
          className="inline-block mt-5 text-sm font-semibold text-indigo-600 hover:underline"
        >
          {actionLabel}
        </Link>
      )}
      {actionLabel && onAction && !actionTo && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 text-sm font-semibold text-indigo-600 hover:underline"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
