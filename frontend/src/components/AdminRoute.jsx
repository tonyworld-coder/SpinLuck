import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import api from "../api/axios";
import { getUser, isAdmin } from "../utils/gameConstants";
import Loader from "./Loader";

/**
 * UI guard for /admin/* routes. Real enforcement is auth:sanctum + admin middleware on the API.
 */
export default function AdminRoute({ children }) {
  const [state, setState] = useState(() =>
    isAdmin() ? "checking" : "denied",
  );

  useEffect(() => {
    if (!localStorage.getItem("token")) {
      setState("denied");
      return;
    }

    if (!isAdmin()) {
      setState("denied");
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        const res = await api.get("/me");
        if (cancelled) {
          return;
        }

        localStorage.setItem("user", JSON.stringify(res.data));

        if (res.data?.role === "admin") {
          setState("allowed");
        } else {
          setState("denied");
        }
      } catch {
        if (!cancelled) {
          setState("denied");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  if (state === "checking") {
    return <Loader text="Checking admin access…" />;
  }

  if (state === "denied") {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
