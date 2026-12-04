import { useState } from "react";
import { Link } from "react-router-dom";
import { useRedirectBrowserBack } from "../hooks/useRedirectBrowserBack";
import { LoaderCircle } from "lucide-react";
import api from "../api/axios";
import AuthLegalLinks from "../components/AuthLegalLinks";
import BrandLogo from "../components/BrandLogo";
import AuthShell from "../components/AuthShell";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

export default function ForgotPassword() {
  useDocumentTitle("Forgot password");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useRedirectBrowserBack("/login", Boolean(message));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const res = await api.post("/forgot-password", { email });
      setMessage(res.data.message || "Check your email for a reset link.");
    } catch (err) {
      if (err.response?.status === 429) {
        setError("Too many attempts. Please wait a minute and try again.");
      } else if (err.response?.data?.errors?.email) {
        setError(err.response.data.errors.email[0]);
      } else {
        setError(err.response?.data?.message || "Could not send reset link.");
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
          <p className="text-gray-500 mt-3">Reset your password</p>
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
          <p className="text-sm text-gray-500">
            Enter the email for your account and we&apos;ll send a reset link if
            it exists.
          </p>

          <input
            type="email"
            name="email"
            required
            placeholder="Email Address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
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
            {loading ? "Sending..." : "Send reset link"}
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
