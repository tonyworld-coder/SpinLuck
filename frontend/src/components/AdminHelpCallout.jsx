/**
 * Collapsible admin tips — keeps pages scannable while preserving guidance.
 */
export default function AdminHelpCallout({ title = "How it works", children }) {
  return (
    <details className="mt-4 max-w-2xl rounded-xl border border-indigo-100 dark:border-indigo-900/50 bg-indigo-50/80 dark:bg-indigo-950/40 text-indigo-950 dark:text-indigo-100 text-sm group">
      <summary className="cursor-pointer list-none px-4 py-3 font-semibold select-none flex items-center justify-between gap-2">
        <span>{title}</span>
        <span className="text-xs font-normal text-indigo-600 dark:text-indigo-300 group-open:hidden">
          Show tips
        </span>
        <span className="text-xs font-normal text-indigo-600 dark:text-indigo-300 hidden group-open:inline">
          Hide
        </span>
      </summary>
      <div className="px-4 pb-4 pt-0 text-indigo-900/90 dark:text-indigo-100/90">{children}</div>
    </details>
  );
}
