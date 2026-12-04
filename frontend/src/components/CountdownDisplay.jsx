import { formatCountdown } from "../utils/gameConstants";
import { isCountdownUrgent } from "../utils/gameHelpers";

export default function CountdownDisplay({
  seconds,
  title,
  subtitle,
  size = "large",
  className = "",
}) {
  const urgent = isCountdownUrgent(seconds);
  const timeClass = size === "large" ? "text-3xl" : "text-2xl";

  return (
    <div
      className={`rounded-xl border p-4 text-center font-medium transition-colors ${
        urgent
          ? "bg-red-100 border-red-400 text-red-900 animate-pulse"
          : "bg-yellow-100 border-yellow-300 text-yellow-900"
      } ${className}`}
    >
      {title && <p className="text-lg">{title}</p>}
      <p className={`${timeClass} font-bold mt-2 tabular-nums`}>{formatCountdown(seconds)}</p>
      {subtitle && <p className="text-sm mt-2 opacity-90">{subtitle}</p>}
      {urgent && (
        <p className="text-sm font-semibold mt-2 text-red-700">
          Hurry — spin starting soon!
        </p>
      )}
    </div>
  );
}
