import { Moon, Sun } from "lucide-react";
import { useTheme } from "../context/ThemeContext";

const variants = {
  sidebar: {
    button:
      "w-full flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm font-medium text-white transition hover:bg-white/10",
    label: "Theme",
  },
  compact: {
    button:
      "inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:bg-slate-50 dark:border-slate-500 dark:bg-slate-800 dark:text-amber-200 dark:hover:bg-slate-600 dark:hover:text-amber-50 dark:hover:border-slate-400",
    label: null,
  },
  auth: {
    button:
      "inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-black/20 text-white backdrop-blur-sm transition hover:bg-black/35",
    label: null,
  },
};

export default function ThemeToggle({
  variant = "compact",
  className = "",
  showLabel = false,
}) {
  const { isDark, toggleTheme } = useTheme();
  const styles = variants[variant] ?? variants.compact;

  return (
    <button
      type="button"
      className={`${styles.button} ${className}`.trim()}
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Light mode" : "Dark mode"}
    >
      {isDark ? <Sun size={20} strokeWidth={2} /> : <Moon size={20} strokeWidth={2} />}
      {showLabel && styles.label ? (
        <span>{isDark ? "Light" : "Dark"}</span>
      ) : null}
    </button>
  );
}
