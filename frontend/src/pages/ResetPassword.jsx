import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  useRedirectBrowserBack,
  useReplaceCurrentHistoryEntry,
} from "../hooks/useRedirectBrowserBack";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import api from "../api/axios";
import AuthLegalLinks from "../components/AuthLegalLinks";
import BrandLogo from "../components/BrandLogo";
import AuthShell from "../components/AuthShell";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

export default function ResetPassword() {
  useDocumentTitle("Reset password");
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const initialEmail = useMemo(
    () => searchParams.get("email") || "",
    [searchParams],
  );
  const token = searchParams.get("token") || "";

  useReplaceCurrentHistoryEntry();
  const [form, setForm] = useState({
    email: initialEmail,
    password: "",
    password_confirmation: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useRedirectBrowserBack("/login", Boolean(message));

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");

    if (!token) {
      setError("Reset link is invalid or missing a token.");
      setLoading(false);
      return;
    }

    try {
      const res = await api.post("/reset-password", {
        token,
        email: form.email,
        password: form.password,
        password_confirmation: form.password_confirmation,
      });

      setMessage(res.data.message || "Password updated.");
      setTimeout(() => navigate("/login", { replace: true }), 1500);
    } catch (err) {
      if (err.response?.status === 429) {
        setError("Too many attempts. Please wait a minute and try again.");
      } else if (err.response?.data?.errors) {
        const first = Object.values(err.response.data.errors)[0];
        setError(Array.isArray(first) ? first[0] : String(first));
      } else {
        setError(err.response?.data?.message || "Could not reset password.");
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
          <p className="text-gray-500 mt-3">Choose a new password</p>
        </div>

        {message && (
          <div className="bg-green-100 text-green-700 p-3 rounded-lg mb-4 text-sm">
            {message}
          </div>
        )}

        {error && (
          <div className="bg-red-100 text-red-700 p-3 rounded-lg mb-4 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="email"
            name="email"
            required
            placeholder="Email Address"
            value={form.email}
            onChange={handleChange}
            className="w-full border border-gray-300 p-4 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />

          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              name="password"
              required
              minLength={8}
              placeholder="New password"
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

          <input
            type="password"
            name="password_confirmation"
            required
            minLength={8}
            placeholder="Confirm new password"
            value={form.password_confirmation}
            onChange={handleChange}
            className="w-full border border-gray-300 p-4 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />

          <button
            type="submit"
            disabled={loading}
            className={`w-full flex items-center justify-center gap-2 text-white font-semibold p-4 rounded-xl transition duration-300 ${
              loading
                ? "bg-indigo-400 cursor-not-allowed"
                : "bg-indigo-600 hover:bg-indigo-700"
            }`}
          >
            {loading && <LoaderCircle className="animate-spin" size={20} />}
            {loading ? "Saving..." : "Reset password"}
          </button>
        </form>

        <p className="text-center text-gray-500 mt-6">
          <Link
            to="/login"
            className="text-indigo-600 font-semibold hover:underline"
          >
            Back to login
          </Link>
        </p>

        <AuthLegalLinks />
      </div>
    </AuthShell>
  );
}
