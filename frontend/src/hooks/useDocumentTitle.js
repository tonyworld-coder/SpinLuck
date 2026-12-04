import { useEffect } from "react";

const APP_NAME = "SpinLuck";

const PATH_TITLES = {
  "/dashboard": "Dashboard",
  "/wallet": "Wallet",
  "/transactions": "Transactions",
  "/bank-accounts": "Bank accounts",
  "/profile": "Profile",
  "/game-lobby": "Game lobby",
  "/two-man-spin": "2-Players Game",
  "/game-history": "Game history",
  "/admin/users": "Players",
  "/admin/withdrawals": "Withdrawals",
  "/admin/announcements": "Announcements",
  "/admin/two-man-spin": "2-Players Game settings",
  "/delete-account": "Delete account",
  "/verify-email": "Verify email",
  "/": "Spin, play, win",
  "/login": "Sign in",
  "/register": "Create account",
  "/forgot-password": "Forgot password",
  "/reset-password": "Reset password",
};

export function titleForPath(pathname) {
  if (PATH_TITLES[pathname]) return PATH_TITLES[pathname];
  if (pathname.startsWith("/games/")) return "Live game";
  if (pathname.startsWith("/terms")) return "Terms";
  if (pathname.startsWith("/privacy")) return "Privacy";
  return null;
}

export function useDocumentTitle(title) {
  useEffect(() => {
    const prev = document.title;
    document.title = title ? `${title} · ${APP_NAME}` : APP_NAME;
    return () => {
      document.title = prev;
    };
  }, [title]);
}

export function useRouteDocumentTitle(pathname) {
  useDocumentTitle(titleForPath(pathname));
}
