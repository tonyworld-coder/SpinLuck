import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { getUser, isAdmin } from "../utils/gameConstants";
import { syncSessionUserUx } from "../utils/sessionUx";
import { unlockGameAudio } from "../utils/gameSounds";
import NotificationBell from "../components/NotificationBell";
import NavbarWalletBalance from "../components/NavbarWalletBalance";
import BrandLogo from "../components/BrandLogo";
import ThemeToggle from "../components/ThemeToggle";
import SupportEmailLink from "../components/SupportEmailLink";
import { useMediaQuery } from "../hooks/useMediaQuery";
import api from "../api/axios";
import AnnouncementBanner from "../components/AnnouncementBanner";
import InstallPrompt from "../components/InstallPrompt";
import OnboardingTour from "../components/OnboardingTour";
import PushPermissionPrompt from "../components/PushPermissionPrompt";
import IdleSessionModal from "../components/IdleSessionModal";
import WinCelebrationsHost from "../components/WinCelebrationsHost";
import { useIdleSession } from "../hooks/useIdleSession";
import { clearSessionActivity } from "../utils/sessionActivity";
import { removeWebPushSubscriptions, syncWebPushSubscription } from "../utils/webPush";
import { useRouteDocumentTitle } from "../hooks/useDocumentTitle";
import { useDuelPublicConfig } from "../hooks/useDuelPublicConfig";
import { usePushEnableReminder } from "../hooks/usePushEnableReminder";
import "./MainLayout.css";

function MainLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  useRouteDocumentTitle(location.pathname);
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const [menuOpen, setMenuOpen] = useState(false);
  const { visible: duelVisible } = useDuelPublicConfig({ poll: true });

  const sessionUser = getUser();
  if (sessionUser) {
    syncSessionUserUx(sessionUser);
  }

  const authed =
    Boolean(sessionUser) ||
    (typeof localStorage !== "undefined" && Boolean(localStorage.getItem("token")));

  const { showWarning, staySignedIn, logout: idleLogout } = useIdleSession(authed);
  usePushEnableReminder(authed);
  useEffect(() => {
    if (!sessionUser?.id) return;
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      syncWebPushSubscription();
    }

    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        syncWebPushSubscription();
      }
    };

    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [sessionUser?.id]);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen || isDesktop) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [menuOpen, isDesktop]);

  // Browsers block Web Audio until the user interacts — unlock on first click/key.
  useEffect(() => {
    const unlock = () => {
      unlockGameAudio();
    };

    window.addEventListener("pointerdown", unlock, { once: true, passive: true });
    window.addEventListener("keydown", unlock, { once: true, passive: true });

    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  const logout = () => {
    removeWebPushSubscriptions();
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    clearSessionActivity();
    navigate("/login", { replace: true });
    api.post("/logout").catch(() => {});
  };

  const closeMenu = () => setMenuOpen(false);

  const navLinkClass = ({ isActive }) =>
    isActive ? "sidebar-link active" : "sidebar-link";

  const navLinks = (
    <>
      <NavLink to="/dashboard" className={navLinkClass} onClick={closeMenu}>
        Dashboard
      </NavLink>

      {!isAdmin() && (
        <>
          <NavLink to="/wallet" className={navLinkClass} onClick={closeMenu}>
            Wallet
          </NavLink>

          <NavLink to="/transactions" className={navLinkClass} onClick={closeMenu}>
            Transactions
          </NavLink>

          <NavLink to="/bank-accounts" className={navLinkClass} onClick={closeMenu}>
            Bank Accounts
          </NavLink>

          <NavLink to="/game-history" className={navLinkClass} onClick={closeMenu}>
            Game History
          </NavLink>

          {duelVisible && (
            <NavLink to="/two-man-spin" className={navLinkClass} onClick={closeMenu}>
              2-Players Game
            </NavLink>
          )}
        </>
      )}

      <NavLink to="/profile" className={navLinkClass} onClick={closeMenu}>
        Profile
      </NavLink>

      <NavLink to="/game-lobby" className={navLinkClass} onClick={closeMenu}>
        {isAdmin() ? "Game Lobby" : "Join Game"}
      </NavLink>

      {isAdmin() && (
        <>
          <NavLink
            to="/admin/users"
            className={navLinkClass}
            onClick={closeMenu}
          >
            Players
          </NavLink>
          <NavLink
            to="/admin/withdrawals"
            className={navLinkClass}
            onClick={closeMenu}
          >
            Withdrawals
          </NavLink>
          <NavLink
            to="/admin/announcements"
            className={navLinkClass}
            onClick={closeMenu}
          >
            Announcements
          </NavLink>
          <NavLink to="/admin/two-man-spin" className={navLinkClass} onClick={closeMenu}>
            2-Players Game
          </NavLink>
        </>
      )}
    </>
  );

  return (
    <div className={`layout ${menuOpen ? "layout-menu-open" : ""}`}>
      <button
        type="button"
        className={`sidebar-backdrop ${menuOpen ? "visible" : ""}`}
        aria-label="Close menu"
        onClick={closeMenu}
      />

      <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <div className="sidebar-scroll">
          <div className="sidebar-header">
            <BrandLogo size="sm" tone="white" className="logo" />
            <button
              type="button"
              className="sidebar-close"
              aria-label="Close menu"
              onClick={closeMenu}
            >
              <X size={22} />
            </button>
          </div>

          <nav className="sidebar-nav">
            {navLinks}
            <SupportEmailLink variant="sidebar" onClick={closeMenu} />
          </nav>
        </div>

        <div className="sidebar-bottom">
          <div className="flex flex-wrap gap-2 text-xs opacity-70 px-1 mb-3">
            <NavLink to="/terms" className="hover:underline" onClick={closeMenu}>
              Terms
            </NavLink>
            <NavLink to="/privacy" className="hover:underline" onClick={closeMenu}>
              Privacy
            </NavLink>
            <NavLink to="/refunds" className="hover:underline" onClick={closeMenu}>
              Refunds
            </NavLink>
            <NavLink to="/fair-play" className="hover:underline" onClick={closeMenu}>
              Fair play
            </NavLink>
          </div>
          <ThemeToggle variant="sidebar" showLabel className="mb-3" />
          <button className="logout-btn" onClick={logout}>
            Logout
          </button>
        </div>
      </aside>

      <header className="mobile-topbar">
        <div className="mobile-topbar-start">
          <button
            type="button"
            className="mobile-menu-btn"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>

        <NavLink
          to="/dashboard"
          className="mobile-topbar-brand"
          aria-label="SpinLuck home"
        >
          <BrandLogo size="sm" markOnly />
        </NavLink>

        <div className="mobile-topbar-actions">
          {sessionUser && <NavbarWalletBalance />}
          <ThemeToggle variant="compact" />
          <NotificationBell />
        </div>
      </header>

      <main className="main-content">
        <div className="desktop-topbar-actions">
          {sessionUser && <NavbarWalletBalance />}
          <ThemeToggle variant="compact" />
          <NotificationBell />
        </div>
        <div className="main-content-body">
          <AnnouncementBanner />
          <Outlet />
        </div>
      </main>

      <WinCelebrationsHost />
      <InstallPrompt />
      <OnboardingTour />
      <PushPermissionPrompt />
      <IdleSessionModal
        open={showWarning}
        onStay={staySignedIn}
        onLogout={idleLogout}
      />
    </div>
  );
}

export default MainLayout;
