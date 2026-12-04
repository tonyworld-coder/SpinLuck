import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import api from "../api/axios";
import { isEmailVerified } from "../utils/gameConstants";
import AuthLegalLinks from "../components/AuthLegalLinks";
import BrandLogo from "../components/BrandLogo";
import AuthShell from "../components/AuthShell";
import { syncSessionUserUx } from "../utils/sessionUx";
import { resetSessionActivity } from "../utils/sessionActivity";
import { syncWebPushSubscription } from "../utils/webPush";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { consumeLoginFlashMessage } from "../utils/loginFlash";

export default function Login() {
  useDocumentTitle("Sign in");
  const navigate = useNavigate();
  const location = useLocation();
  const [flashMessage] = useState(() => {
    const fromSession = consumeLoginFlashMessage();
    if (fromSession) {
      return fromSession;
    }

    try {
      const raw = new URLSearchParams(window.location.search).get("message");
      return raw ? decodeURIComponent(raw) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (!params.has("message") && !location.state?.message) {
      return;
    }

    params.delete("message");
    const search = params.toString();
    navigate(
      { pathname: location.pathname, search: search ? `?${search}` : "" },
      { replace: true, state: null },
    );
  }, [location.pathname, location.state?.message, navigate]);
  const idleLogoutMessage =
    flashMessage && String(flashMessage).toLowerCase().includes("inactivity");
  const suspendedMessage =
    flashMessage && String(flashMessage).toLowerCase().includes("suspended");
  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const [showPassword, setShowPassword] = useState(false);

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setLoading(true);
    setErrors({});

    try {
      const res = await api.post("/login", form);

      localStorage.setItem("token", res.data.token);
      localStorage.setItem("user", JSON.stringify(res.data.user));
      syncSessionUserUx(res.data.user);
      resetSessionActivity();
      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        void syncWebPushSubscription().catch(() => {});
      }

      const user = res.data.user;
      navigate(isEmailVerified(user) ? "/dashboard" : "/verify-email", {
        replace: true,
      });
    } catch (err) {
      const apiMessage = err.response?.data?.message;
      const validation =
        err.response?.data?.errors &&
        Object.values(err.response.data.errors).flat?.()?.[0];

      if (apiMessage) {
        setErrors({ general: [apiMessage] });
      } else if (validation) {
        setErrors({ general: [String(validation)] });
      } else if (err.code === "ECONNABORTED") {
        setErrors({
          general: [
            "Request timed out. Is the API running? (php artisan serve on port 8000)",
          ],
        });
      } else if (!err.response) {
        const base = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";
        setErrors({
          general: [
            `Cannot reach the API at ${base}. Use npm run dev (not production spinluck.ng) and php artisan serve.`,
          ],
        });
      } else {
        setErrors({
          general: [`Sign-in failed (${err.response.status}). Try again.`],
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell>
      <div className="auth-card bg-white w-full max-w-md p-8 rounded-3xl shadow-2xl">
        <div className="text-center mb-8">
          <BrandLogo size="lg" className="justify-center" />
          <p className="text-gray-500 mt-3">Welcome back</p>
        </div>

        {flashMessage && (
          <div
            className={`p-3 rounded-lg mb-4 text-sm ${
              suspendedMessage
                ? "bg-red-50 text-red-900 border border-red-200"
                : idleLogoutMessage
                  ? "bg-amber-50 text-amber-900 border border-amber-200"
                  : "bg-green-100 text-green-800"
            }`}
          >
            {flashMessage}
          </div>
        )}

        {errors.general && (
          <div className="bg-red-100 text-red-700 p-3 rounded-lg mb-4">
            {errors.general[0]}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="email"
            name="email"
            placeholder="Email Address"
            value={form.email}
            onChange={handleChange}
            className="w-full border border-gray-300 p-4 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />

          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              name="password"
              placeholder="Password"
              value={form.password}
              onChange={handleChange}
              className="w-full border border-gray-300 p-4 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />

            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500"
            >
              {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>

          <div className="text-right">
            <Link
              to="/forgot-password"
              className="text-sm text-indigo-600 font-semibold hover:underline"
            >
              Forgot password?
            </Link>
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`w-full flex items-center justify-center gap-2 text-white font-semibold p-4 rounded-xl transition duration-300
            ${
              loading
                ? "bg-indigo-400 cursor-not-allowed"
                : "bg-indigo-600 hover:bg-indigo-700"
            }`}
          >
            {loading && <LoaderCircle className="animate-spin" size={20} />}

            {loading ? "Logging in..." : "Login"}
          </button>
        </form>
        <p className="text-center text-gray-500 mt-6">
          Don’t have an account?
          <Link
            to="/register"
            className="text-indigo-600 font-semibold ml-1 hover:underline"
          >
            Register
          </Link>
        </p>

        <AuthLegalLinks />
      </div>
    </AuthShell>
  );
}
