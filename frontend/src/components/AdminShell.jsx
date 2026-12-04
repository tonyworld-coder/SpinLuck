import { NavLink } from "react-router-dom";
import {
  Megaphone,
  Swords,
  Users,
  Wallet,
  Wrench,
} from "lucide-react";
import "../styles/adminPages.css";

const ADMIN_LINKS = [
  { to: "/admin/users", label: "Players", end: true, icon: Users },
  { to: "/admin/withdrawals", label: "Withdrawals", icon: Wallet },
  { to: "/admin/announcements", label: "Announcements", icon: Megaphone },
  { to: "/admin/two-man-spin", label: "2-Players", icon: Swords },
  { to: "/admin/maintenance", label: "Maintenance", icon: Wrench },
];

function navPillClass({ isActive }) {
  return [
    "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-medium transition whitespace-nowrap shrink-0",
    isActive
      ? "bg-violet-600 text-white shadow-sm shadow-violet-600/30"
      : "bg-white dark:bg-slate-800 text-gray-700 dark:text-slate-200 border border-gray-200/90 dark:border-slate-600 hover:border-violet-300 hover:text-violet-700 dark:hover:border-violet-500",
  ].join(" ");
}

/**
 * Shared layout for admin pages: section nav, hero, title, optional header actions.
 */
export default function AdminShell({
  title,
  description,
  actions,
  children,
  maxWidth = "max-w-5xl",
  showSectionNav = true,
  icon: HeroIcon,
}) {
  return (
    <div className={`admin-page-root ${maxWidth} mx-auto`}>
      {showSectionNav && (
        <nav className="admin-section-nav mb-4" aria-label="Admin sections">
          {ADMIN_LINKS.map(({ to, label, end, icon: Icon }) => (
            <NavLink key={to} to={to} end={end} className={navPillClass}>
              <Icon size={15} aria-hidden />
              {label}
            </NavLink>
          ))}
        </nav>
      )}

      {(HeroIcon || title) && (
        <div className="admin-hero">
          <div className="flex gap-3 min-w-0">
            {HeroIcon && (
              <div className="admin-hero-icon">
                <HeroIcon size={22} strokeWidth={2} aria-hidden />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">{title}</h1>
              {description && (
                <p className="text-violet-100/90 mt-1 text-sm leading-relaxed max-w-xl">
                  {description}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {actions ? (
        <div className="flex flex-wrap justify-end gap-2 mb-5">{actions}</div>
      ) : null}

      {children}
    </div>
  );
}
