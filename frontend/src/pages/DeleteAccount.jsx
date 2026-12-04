import { Link, useNavigate } from "react-router-dom";
import AuthLegalLinks from "../components/AuthLegalLinks";
import AuthShell from "../components/AuthShell";
import BrandLogo from "../components/BrandLogo";
import DeleteAccountForm from "../components/DeleteAccountForm";
import { getUser, isAdmin, isEmailVerified } from "../utils/gameConstants";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

/** Full-page delete — mainly for verified users (profile, legal links). */
export default function DeleteAccount() {
  useDocumentTitle("Delete account");
  const navigate = useNavigate();
  const verified = isEmailVerified(getUser());
  const cancelTo = verified ? "/profile" : "/verify-email";

  if (isAdmin()) {
    return (
      <AuthShell>
        <div className="auth-card bg-white w-full max-w-md p-8 rounded-3xl shadow-2xl">
          <BrandLogo size="lg" className="justify-center mb-6" />
          <h1 className="text-xl font-bold mb-4">Delete account</h1>
          <p className="text-gray-600 text-sm">Admin accounts cannot be self-deleted from the app.</p>
          <Link to="/dashboard" className="text-indigo-600 hover:underline mt-4 inline-block text-sm font-semibold">
            Back to dashboard
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <div className="auth-card bg-white w-full max-w-md p-8 rounded-3xl shadow-2xl">
        <BrandLogo size="lg" className="justify-center mb-6" />
        <h1 className="text-xl font-bold mb-2 text-center">Delete account</h1>
        <p className="text-gray-600 text-sm mb-2 text-center">
          This permanently removes your profile, login, and bank details.
        </p>

        <DeleteAccountForm onCancel={() => navigate(cancelTo, { replace: true })} />

        <AuthLegalLinks />
      </div>
    </AuthShell>
  );
}
