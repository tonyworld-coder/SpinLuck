import { Navigate } from "react-router-dom";
import { isEmailVerified } from "../utils/gameConstants";
import LandingPage from "./LandingPage";

export default function HomeRoute() {
  const token = localStorage.getItem("token");

  if (token) {
    try {
      const user = JSON.parse(localStorage.getItem("user") || "null");
      return (
        <Navigate to={isEmailVerified(user) ? "/dashboard" : "/verify-email"} replace />
      );
    } catch {
      return <Navigate to="/dashboard" replace />;
    }
  }

  return <LandingPage />;
}
