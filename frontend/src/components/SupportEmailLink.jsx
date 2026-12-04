import { Mail } from "lucide-react";
import { getSupportEmail, getSupportMailtoHref } from "../utils/supportEmail";

/**
 * @param {"inline" | "sidebar" | "footer"} variant
 */
export default function SupportEmailLink({
  variant = "inline",
  className = "",
  subject = "SpinLuck support",
  onClick,
}) {
  const email = getSupportEmail();
  const href = getSupportMailtoHref(subject);

  if (variant === "sidebar") {
    return (
      <a
        href={href}
        onClick={onClick}
        className={`sidebar-link flex items-center gap-2 ${className}`.trim()}
      >
        <Mail size={18} strokeWidth={2} />
        Contact support
      </a>
    );
  }

  if (variant === "footer") {
    return (
      <a
        href={href}
        className={`inline-flex items-center gap-1.5 text-indigo-600 font-semibold hover:underline dark:text-indigo-300 ${className}`.trim()}
      >
        <Mail size={16} />
        {email}
      </a>
    );
  }

  return (
    <a
      href={href}
      className={`text-indigo-600 font-semibold hover:underline dark:text-indigo-300 ${className}`.trim()}
    >
      {email}
    </a>
  );
}
