import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { LoaderCircle, MailCheck } from "lucide-react";
import api from "../api/axios";
import AuthLegalLinks from "../components/AuthLegalLinks";
import BrandLogo from "../components/BrandLogo";
import AuthShell from "../components/AuthShell";
import DeleteAccountForm from "../components/DeleteAccountForm";
import { getUser, isEmailVerified } from "../utils/gameConstants";
import { syncSessionUserUx } from "../utils/sessionUx";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import {
  useRedirectBrowserBack,
  useReplaceCurrentHistoryEntry,
} from "../hooks/useRedirectBrowserBack";

const statusCopy = {
  success: "Your email is verified. You can use your account now.",
  already: "This email was already verified.",
  invalid: "This verification link is invalid or has expired.",
};

export default function VerifyEmail() {
  useDocumentTitle("Verify email");
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const registrationMessage = location.state?.registrationMessage;
  const status = searchParams.get("status");
  const cached = getUser();
  const [hasSession] = useState(() => Boolean(localStorage.getItem("token")));
  const emailLinkComplete = status === "success" || status === "already";
  const backTarget = hasSession ? "/dashboard" : "/login";

  useReplaceCurrentHistoryEntry();
  useRedirectBrowserBack(backTarget, emailLinkComplete);
  const [email, setEmail] = useState(cached?.email ?? "");
  const [checking, setChecking] = useState(hasSession);
  const [resendLoading, setResendLoading] = useState(false);
  const [message, setMessage] = useState(status ? statusCopy[status] ?? "" : "");
  const [error, setError] = useState("");
  const [showDelete, setShowDelete] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      setChecking(false);
      if (status === "success" || status === "already") {
        setMessage(
          (statusCopy[status] ?? "") + " Please log in to continue.",
        );
      }
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        const res = await api.get("/me");
        if (cancelled) return;

        localStorage.setItem("user", JSON.stringify(res.data));
        syncSessionUserUx(res.data);
        setEmail(res.data.email ?? "");

        if (isEmailVerified(res.data)) {
          navigate("/dashboard", { replace: true });
        }
      } catch {
        if (!cancelled) {
          setError("Could not refresh your account. Try logging in again.");
        }
      } finally {
        if (!cancelled) setChecking(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [navigate, status]);

  const handleResend = async () => {
    setResendLoading(true);
    setError("");
    setMessage("");

    try {
      const res = await api.post("/email/verification-notification");
      const sent = res.data?.verification_email_sent !== false;
      setMessage(
        sent
          ? res.data.message ||
              "Verification link sent. Check Spam and Promotions on Gmail."
          : res.data.message || "Could not send verification email.",
      );
    } catch (err) {
      if (err.response?.status === 401) {
        setError("Please log in again to resend the verification email.");
      } else if (err.response?.status === 429) {
        setError("Too many attempts. Wait a minute and try again.");
      } else {
        setError(
          err.response?.data?.message || "Could not send verification email.",
        );
      }
    } finally {
      setResendLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login", { replace: true });
  };

  if (checking) {
    return (
      <AuthShell>
        <div className="auth-card bg-white w-full max-w-md p-8 rounded-3xl shadow-2xl text-center">
          <LoaderCircle className="animate-spin mx-auto text-indigo-600" size={32} />
          <p className="text-gray-500 mt-4">Checking verification status…</p>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <div className="auth-card bg-white w-full max-w-md p-8 rounded-3xl shadow-2xl">
        <div className="flex flex-col items-center text-center mb-8 gap-4">
          <BrandLogo size="lg" className="justify-center" />
          <div
            className="flex items-center justify-center w-14 h-14 rounded-full bg-indigo-100 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-300 shrink-0"
            aria-hidden
          >
            <MailCheck size={28} />
          </div>
          <div className="space-y-2 w-full">
            <h1 className="text-xl font-bold dark:text-slate-50">Verify your email</h1>
            <p className="text-gray-500 dark:text-slate-400 text-sm">
              We sent a link to{" "}
              <span className="font-semibold text-gray-700 dark:text-slate-200">
                {email || "your email"}
              </span>
              . Open it on this device to unlock wallet, games, and withdrawals.
            </p>
            <p className="text-gray-500 dark:text-slate-400 text-xs leading-relaxed">
              Gmail users: check <strong>Spam</strong> and <strong>Promotions</strong>, and search
              for &quot;SpinLuck&quot; or &quot;Verify your SpinLuck email&quot;. Delivery can take a
              few minutes.
            </p>
          </div>
        </div>

        {registrationMessage && (
          <div className="bg-amber-100 text-amber-900 p-3 rounded-lg mb-4 text-sm">
            {registrationMessage}
          </div>
        )}

        {message && (
          <div className="bg-green-100 text-green-800 p-3 rounded-lg mb-4 text-sm">
            {message}
          </div>
        )}

        {error && (
          <div className="bg-red-100 text-red-700 p-3 rounded-lg mb-4 text-sm">
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={handleResend}
          disabled={resendLoading || !hasSession}
          className={`w-full flex items-center justify-center gap-2 text-white font-semibold p-4 rounded-xl transition duration-300 mb-3
            ${
              resendLoading || !hasSession
                ? "bg-indigo-400 cursor-not-allowed"
                : "bg-indigo-600 hover:bg-indigo-700"
            }`}
        >
          {resendLoading && <LoaderCircle className="animate-spin" size={20} />}
          {resendLoading ? "Sending…" : "Resend verification email"}
        </button>

        {!hasSession && (
          <p className="text-center text-sm text-gray-500 mb-3">
            <Link to="/login" className="text-indigo-600 font-semibold hover:underline">
              Log in
            </Link>{" "}
            to resend the link.
          </p>
        )}

        <button
          type="button"
          onClick={logout}
          className="w-full text-sm text-gray-600 hover:text-gray-800 py-2 font-medium"
        >
          Wrong account? Sign out
        </button>

        {hasSession && !showDelete && (
          <p className="text-center text-xs text-gray-400 mt-1 mb-2">
            Registered by mistake?{" "}
            <button
              type="button"
              onClick={() => setShowDelete(true)}
              className="text-red-600 hover:underline font-medium"
            >
              Delete account
            </button>
          </p>
        )}

        {hasSession && showDelete && (
          <DeleteAccountForm embedded onCancel={() => setShowDelete(false)} />
        )}

        <AuthLegalLinks showDeleteLink={false} />
      </div>
    </AuthShell>
  );
}
