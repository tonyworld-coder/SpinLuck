import { useCallback, useEffect, useState } from "react";
import api from "../api/axios";
import { getUser, isAdmin } from "../utils/gameConstants";

export const MAINTENANCE_EVENT = "spinluck:maintenance";

export function readMaintenanceFromUser(user = getUser()) {
  return {
    enabled: Boolean(user?.maintenance_mode),
    bypass: Boolean(user?.maintenance_bypass) || user?.role === "admin" || isAdmin(),
    message: user?.maintenance_message || "",
  };
}

export function useMaintenanceStatus({ pollMs = 60_000 } = {}) {
  const [status, setStatus] = useState(() => ({
    loading: true,
    enabled: false,
    bypass: readMaintenanceFromUser().bypass,
    message: "",
  }));

  const refresh = useCallback(async () => {
    const token = localStorage.getItem("token");
    try {
      const requests = [api.get("/maintenance/status", { skipAuthRedirect: true })];
      if (token) {
        requests.push(api.get("/me", { skipAuthRedirect: true }));
      }

      const [statusRes, meRes] = await Promise.all(requests);
      let bypass =
        statusRes.data?.bypass ??
        (meRes?.data ? readMaintenanceFromUser(meRes.data).bypass : readMaintenanceFromUser().bypass);

      if (meRes?.data) {
        localStorage.setItem("user", JSON.stringify(meRes.data));
        bypass = readMaintenanceFromUser(meRes.data).bypass;
      }

      setStatus({
        loading: false,
        enabled: Boolean(statusRes.data?.enabled),
        bypass,
        message: statusRes.data?.message || meRes?.data?.maintenance_message || "",
      });
    } catch {
      setStatus((prev) => ({ ...prev, loading: false }));
    }
  }, []);

  useEffect(() => {
    refresh();
    if (!pollMs) return undefined;
    const id = setInterval(refresh, pollMs);
    return () => clearInterval(id);
  }, [pollMs, refresh]);

  useEffect(() => {
    const onMaintenance = (event) => {
      setStatus((prev) => ({
        ...prev,
        loading: false,
        enabled: true,
        bypass: false,
        message: event.detail?.message || prev.message,
      }));
    };
    window.addEventListener(MAINTENANCE_EVENT, onMaintenance);
    return () => window.removeEventListener(MAINTENANCE_EVENT, onMaintenance);
  }, []);

  return { ...status, refresh };
}
