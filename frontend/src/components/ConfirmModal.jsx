import { LoaderCircle } from "lucide-react";

const variantStyles = {
  approve: {
    icon: "bg-green-100 text-green-600",
    button: "bg-green-600 hover:bg-green-700 text-white",
  },
  reject: {
    icon: "bg-red-100 text-red-600",
    button: "bg-red-600 hover:bg-red-700 text-white",
  },
  default: {
    icon: "bg-indigo-100 text-indigo-600",
    button: "bg-indigo-600 hover:bg-indigo-700 text-white",
  },
};

export default function ConfirmModal({
  open,
  title,
  message,
  details = [],
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "default",
  loading = false,
  onConfirm,
  onCancel,
  children,
}) {
  if (!open) return null;

  const styles = variantStyles[variant] ?? variantStyles.default;

  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      onClick={loading ? undefined : onCancel}
    >
      <div
        className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
      >
        <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-4 ${styles.icon}`}>
          {variant === "approve" && (
            <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
          {variant === "reject" && (
            <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 18L18 6M6 6l12 12" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
          {variant === "default" && (
            <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2">
              <path
                d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </div>

        <h2 id="confirm-modal-title" className="text-xl font-bold mb-2">
          {title}
        </h2>
        <p className="text-gray-600">{message}</p>

        {details.length > 0 && (
          <div className="bg-gray-50 rounded-xl p-4 my-4 text-sm space-y-2 border border-gray-100">
            {details.map((item) => (
              <div key={item.label} className="flex justify-between gap-4">
                <span className="text-gray-500">{item.label}</span>
                <span className="font-medium text-right">{item.value}</span>
              </div>
            ))}
          </div>
        )}

        {children && <div className="mt-4">{children}</div>}

        <div className="flex gap-3 mt-6">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="flex-1 py-3 rounded-xl bg-gray-100 text-gray-700 hover:bg-gray-200 disabled:opacity-60"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`relative flex-1 min-h-[48px] py-3 px-3 rounded-xl flex items-center justify-center disabled:opacity-60 ${styles.button}`}
          >
            {loading ? (
              <span className="absolute inset-0 flex items-center justify-center">
                <LoaderCircle className="animate-spin" size={20} aria-hidden />
                <span className="sr-only">Please wait</span>
              </span>
            ) : (
              <span className="text-center leading-snug">{confirmLabel}</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
