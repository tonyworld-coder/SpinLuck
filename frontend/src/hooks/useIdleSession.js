import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";
import { removeWebPushSubscriptions } from "../utils/webPush";
import {
  clearSessionActivity,
  getLastActivityAt,
  resetSessionActivity,
  touchSessionActivity,
} from "../utils/sessionActivity";
import { isAdmin } from "../utils/gameConstants";
import { setLoginFlashMessage } from "../utils/loginFlash";

const DEFAULT_IDLE_MINUTES = Number(import.meta.env.VITE_IDLE_LOGOUT_MINUTES) || 30;
const DEFAULT_WARN_MINUTES = Number(import.meta.env.VITE_IDLE_WARN_MINUTES) || 5;
const ADMIN_IDLE_MINUTES = Number(import.meta.env.VITE_IDLE_LOGOUT_MINUTES_ADMIN) || 20;

function idleLimitMs() {
  return (isAdmin() ? ADMIN_IDLE_MINUTES : DEFAULT_IDLE_MINUTES) * 60 * 1000;
}

function warnBeforeMs() {
  return DEFAULT_WARN_MINUTES * 60 * 1000;
}

export function useIdleSession(enabled = true) {
  const navigate = useNavigate();
  const [showWarning, setShowWarning] = useState(false);
  const warnedRef = useRef(false);
  const logoutRef = useRef(null);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  const logout = useCallback(() => {
    removeWebPushSubscriptions();
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    clearSessionActivity();
    setShowWarning(false);
    api.post("/logout").catch(() => {});
    setLoginFlashMessage("You were signed out after a period of inactivity.");
    navigate("/login", { replace: true });
  }, [navigate]);

  logoutRef.current = logout;

  const staySignedIn = useCallback(() => {
    resetSessionActivity();
    warnedRef.current = false;
    setShowWarning(false);
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;

    const onActivity = () => {
      if (!enabledRef.current) return;
      touchSessionActivity();
      if (warnedRef.current) {
        warnedRef.current = false;
        setShowWarning(false);
      }
    };

    const events = ["pointerdown", "keydown", "touchstart", "scroll"];
    events.forEach((ev) => window.addEventListener(ev, onActivity, { passive: true }));

    const tick = () => {
      if (!enabledRef.current) return;

      const idleMs = Date.now() - getLastActivityAt();
      const limit = idleLimitMs();
      const warnThreshold = Math.max(0, limit - warnBeforeMs());

      if (idleMs >= limit) {
        logoutRef.current?.();
        return;
      }

      if (idleMs >= warnThreshold) {
        if (!warnedRef.current) {
          warnedRef.current = true;
          setShowWarning(true);
        }
      } else if (warnedRef.current) {
        warnedRef.current = false;
        setShowWarning(false);
      }
    };

    const interval = setInterval(tick, 5000);
    tick();

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, onActivity));
      clearInterval(interval);
    };
  }, [enabled]);

  return { showWarning, staySignedIn, logout };
}
