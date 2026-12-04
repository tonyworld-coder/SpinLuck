import { Link } from "react-router-dom";
import SupportEmailLink from "./SupportEmailLink";

export default function AuthLegalLinks({ showDeleteLink = true }) {
  return (
    <>
      <p className="text-center text-xs text-gray-400 mt-6">
        Need help? <SupportEmailLink className="text-xs" />
      </p>
      <p className="text-center text-xs text-gray-400 mt-2 space-x-2">
        <Link to="/terms" className="hover:text-indigo-600 hover:underline">
          Terms
        </Link>
        <span>·</span>
        <Link to="/privacy" className="hover:text-indigo-600 hover:underline">
          Privacy
        </Link>
        <span>·</span>
        <Link to="/refunds" className="hover:text-indigo-600 hover:underline">
          Refunds
        </Link>
        <span>·</span>
        <Link to="/fair-play" className="hover:text-indigo-600 hover:underline">
          Fair play
        </Link>
        {showDeleteLink && (
          <>
            <span>·</span>
            <Link to="/delete-account" className="hover:text-indigo-600 hover:underline">
              Delete account
            </Link>
          </>
        )}
      </p>
    </>
  );
}
