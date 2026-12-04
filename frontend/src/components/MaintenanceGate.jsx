import { getUser, isAdmin } from "../utils/gameConstants";
import { useMaintenanceStatus } from "../hooks/useMaintenanceStatus";
import MaintenanceScreen from "../pages/MaintenanceScreen";
import RouteFallback from "./RouteFallback";

export default function MaintenanceGate({ children }) {
  const user = getUser();
  const adminUser = user?.role === "admin" || isAdmin();
  const { loading, enabled, bypass, message } = useMaintenanceStatus();

  if (adminUser) {
    return children;
  }

  if (loading) {
    return <RouteFallback />;
  }

  if (enabled && !bypass) {
    return <MaintenanceScreen message={message} />;
  }

  return children;
}
