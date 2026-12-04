import { Navigate } from "react-router-dom";
import { isAdmin } from "../utils/gameConstants";

export default function PlayerRoute({ children }) {
  if (isAdmin()) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
