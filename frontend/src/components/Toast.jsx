import { useEffect } from "react";
import { CheckCircle, XCircle, X } from "lucide-react";

/**
 * Fixed viewport toast — use for feedback when the action is below the fold.
 */
export default function Toast({
  open,
  message,
  type = "success",
  onClose,
  durationMs = 4000,
}) {
  useEffect(() => {
    if (!open || !message) return undefined;

    const timer = setTimeout(() => {
      onClose?.();
    }, durationMs);

    return () => clearTimeout(timer);
  }, [open, message, durationMs, onClose]);

  if (!open || !message) return null;

  const isError = type === "error";

  return (
    <div
      className="fixed top-4 left-4 right-4 z-[100] flex justify-center pointer-events-none sm:top-6 sm:left-auto sm:right-6 sm:justify-end"
      role="status"
      aria-live="polite"
    >
      <div
        className={`pointer-events-auto flex items-start gap-3 max-w-md w-full sm:w-auto shadow-lg rounded-2xl px-4 py-3 border ${
          isError
            ? "bg-red-50 text-red-800 border-red-200"
            : "bg-green-50 text-green-800 border-green-200"
        }`}
      >
        {isError ? (
          <XCircle className="shrink-0 mt-0.5" size={20} />
        ) : (
          <CheckCircle className="shrink-0 mt-0.5" size={20} />
        )}
        <p className="text-sm font-medium flex-1 pt-0.5">{message}</p>
        <button
          type="button"
          onClick={onClose}
          className="shrink-0 opacity-60 hover:opacity-100 p-0.5"
          aria-label="Dismiss"
        >
          <X size={18} />
        </button>
      </div>
    </div>
  );
}
