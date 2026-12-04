import { LogOut, Wrench } from "lucide-react";
import { useNavigate } from "react-router-dom";
import BrandLogo from "../components/BrandLogo";
import api from "../api/axios";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { clearSessionActivity } from "../utils/sessionActivity";
import { removeWebPushSubscriptions } from "../utils/webPush";

export default function MaintenanceScreen({ message }) {
  useDocumentTitle("Maintenance");
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await api.post("/logout", {}, { skipAuthRedirect: true });
    } catch {
      // ignore
    }
    await removeWebPushSubscriptions();
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    clearSessionActivity();
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center px-6 py-12 bg-gradient-to-b from-violet-950 via-slate-900 to-slate-950 text-white">
      <BrandLogo className="mb-8" size="lg" tone="white" />
      <div className="max-w-md w-full rounded-2xl border border-white/10 bg-white/5 backdrop-blur-sm p-8 text-center shadow-xl">
        <div className="mx-auto w-14 h-14 rounded-full bg-amber-500/20 flex items-center justify-center mb-4">
          <Wrench size={28} className="text-amber-300" aria-hidden />
        </div>
        <h1 className="text-xl font-bold tracking-tight">Under maintenance</h1>
        <p className="mt-3 text-sm text-violet-100/90 leading-relaxed">
          {message ||
            "SpinLuck is temporarily unavailable while we make improvements. Please check back soon."}
        </p>
        <button
          type="button"
          onClick={handleLogout}
          className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-white/10 hover:bg-white/15 px-4 py-2.5 text-sm font-semibold"
        >
          <LogOut size={16} aria-hidden />
          Sign out
        </button>
      </div>
    </div>
  );
}
