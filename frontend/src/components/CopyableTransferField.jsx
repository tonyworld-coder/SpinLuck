import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { copyToClipboard } from "../utils/copyToClipboard";

/**
 * Paystack-style row: label, value, copy button.
 */
export default function CopyableTransferField({
  label,
  displayValue,
  copyValue,
  onCopied,
  onCopyFailed,
  mono = false,
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyToClipboard(copyValue ?? displayValue);
    if (ok) {
      setCopied(true);
      onCopied?.();
      window.setTimeout(() => setCopied(false), 2000);
    } else {
      onCopyFailed?.();
    }
  };

  return (
    <div className="flex items-start justify-between gap-3 py-3 border-b border-gray-200/80 dark:border-slate-600/80 last:border-0">
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">
          {label}
        </p>
        <p
          className={`mt-0.5 text-base font-semibold text-gray-900 dark:text-white break-all ${
            mono ? "font-mono text-lg" : ""
          }`}
        >
          {displayValue}
        </p>
      </div>
      <button
        type="button"
        onClick={handleCopy}
        className="shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-gray-200 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-violet-700 dark:text-violet-300 hover:bg-violet-50 dark:hover:bg-slate-700 transition"
        aria-label={`Copy ${label}`}
      >
        {copied ? (
          <>
            <Check size={16} aria-hidden />
            Copied
          </>
        ) : (
          <>
            <Copy size={16} aria-hidden />
            Copy
          </>
        )}
      </button>
    </div>
  );
}
