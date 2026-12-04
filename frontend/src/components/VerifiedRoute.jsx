import { Navigate } from "react-router-dom";
import { getUser, isEmailVerified } from "../utils/gameConstants";

export default function VerifiedRoute({ children }) {
  const user = getUser();

  if (!isEmailVerified(user)) {
    return <Navigate to="/verify-email" replace />;
  }

  return children;
}
