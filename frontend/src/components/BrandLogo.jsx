import SpinLuckMark from "./SpinLuckMark";

const sizeMap = {
  sm: { mark: 28, text: "text-xl" },
  md: { mark: 36, text: "text-2xl" },
  lg: { mark: 44, text: "text-4xl" },
};

/**
 * Mark + wordmark lockup for auth, sidebar, and headers.
 * @param {"sm"|"md"|"lg"} size
 * @param {"indigo"|"white"} tone — text color on light vs dark UI
 * @param {boolean} markOnly — favicon-style mark without word
 */
export default function BrandLogo({
  size = "md",
  tone = "indigo",
  markOnly = false,
  className = "",
}) {
  const dims = sizeMap[size] ?? sizeMap.md;
  const textColor =
    tone === "white" ? "text-white" : "text-indigo-600";

  if (markOnly) {
    return (
      <span className={`inline-flex ${className}`}>
        <SpinLuckMark size={dims.mark} />
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <SpinLuckMark size={dims.mark} />
      <span className={`font-bold tracking-tight leading-none ${dims.text} ${textColor}`}>
        SpinLuck
      </span>
    </span>
  );
}
