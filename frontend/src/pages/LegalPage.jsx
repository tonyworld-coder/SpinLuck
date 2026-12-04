import { Link } from "react-router-dom";
import AuthLegalLinks from "../components/AuthLegalLinks";
import BrandLogo from "../components/BrandLogo";
import AuthShell from "../components/AuthShell";
import SupportEmailLink from "../components/SupportEmailLink";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

const TITLES = {
  terms: "Terms of Service",
  privacy: "Privacy Policy",
  refunds: "Refund & Cancellation Policy",
  "fair-play": "Fair Play & Draw Integrity",
};

const CONTENT = {
  terms: (
    <>
      <p>
        By creating a SpinLuck account or using the platform, you agree to these
        Terms of Service. SpinLuck is a skill-and-chance game platform where
        players may deposit funds, join lobbies, and compete for prizes according
        to published game rules.
      </p>
      <h2 className="text-lg font-semibold text-gray-900 mt-6 mb-2">
        Eligibility
      </h2>
      <p>
        You must be at least 18 years old (or the age of majority in your
        jurisdiction) and legally allowed to participate in online games for
        money where you live. You are responsible for complying with local laws.
      </p>
      <h2 className="text-lg font-semibold text-gray-900 mt-6 mb-2">
        Accounts & security
      </h2>
      <p>
        Keep your login credentials confidential. Activity under your account is
        treated as yours. We may suspend or close accounts for fraud, abuse,
        multi-accounting, or violation of these terms.
      </p>
      <h2 className="text-lg font-semibold text-gray-900 mt-6 mb-2">
        Games & wallet
      </h2>
      <p>
        Entry fees are deducted when you join a game. Outcomes are determined by
        the game engine once the lobby rules are met. Wallet balances, locks for
        pending withdrawals, and prize credits are shown in your account. Game
        results are final once a spin stage is completed, except where we cancel
        a game and issue refunds under the Refund Policy.
      </p>
      <h2 className="text-lg font-semibold text-gray-900 mt-6 mb-2">
        Deposits & withdrawals
      </h2>
      <p>
        Deposits are processed via Paystack. Withdrawals are subject to
        verification and admin approval before funds are sent to your saved bank
        account. We may request additional information to process payouts.
      </p>
      <h2 className="text-lg font-semibold text-gray-900 mt-6 mb-2">
        Prohibited use
      </h2>
      <p>
        Do not attempt to manipulate games, exploit bugs, launder money, harass
        other users, or use automated bots against the service.
      </p>
      <h2 className="text-lg font-semibold text-gray-900 mt-6 mb-2">
        Changes
      </h2>
      <p>
        We may update these terms. Continued use after changes means you accept
        the updated terms. For questions, contact support through the channels
        published on the site.
      </p>
    </>
  ),
  privacy: (
    <>
      <p>
        This Privacy Policy explains what personal data SpinLuck collects and how
        we use it when you register, fund your wallet, join games, or contact us.
      </p>
      <h2 className="text-lg font-semibold text-gray-900 mt-6 mb-2">
        Data we collect
      </h2>
      <ul className="list-disc pl-5 space-y-1">
        <li>Account details: name, username, email, phone, password hash</li>
        <li>Profile image (if you upload one)</li>
        <li>Bank account details you submit for withdrawals</li>
        <li>Transaction, deposit, withdrawal, and game participation records</li>
        <li>Chat messages you send in game lobbies</li>
        <li>Technical logs (IP, device/browser) needed for security</li>
      </ul>
      <h2 className="text-lg font-semibold text-gray-900 mt-6 mb-2">
        How we use data
      </h2>
      <p>
        We use your data to operate the service (authentication, games, wallet,
        notifications), process payments via Paystack, prevent fraud, comply with
        law, and improve reliability. We do not sell your personal data.
      </p>
      <h2 className="text-lg font-semibold text-gray-900 mt-6 mb-2">
        Deleting your account
      </h2>
      <p>
        Signed-in users can delete their account from Profile → Delete account, or at{" "}
        <Link to="/delete-account" className="text-indigo-600 hover:underline">
          /delete-account
        </Link>
        . We remove personal profile data, bank details, and login access. Anonymized
        transaction and game records may be retained where required for fraud prevention,
        disputes, and legal obligations.
      </p>
      <h2 className="text-lg font-semibold text-gray-900 mt-6 mb-2">
        Sharing
      </h2>
      <p>
        Payment data is shared with Paystack as needed to process deposits.
        Hosting and infrastructure providers may process data on our behalf under
        confidentiality. We may disclose information if required by law or to
        protect users and the platform.
      </p>
      <h2 className="text-lg font-semibold text-gray-900 mt-6 mb-2">
        Retention & security
      </h2>
      <p>
        We retain account and transaction records as long as needed for operations
        and legal obligations. Access is restricted and transmission to the API
        should use HTTPS in production.
      </p>
      <h2 className="text-lg font-semibold text-gray-900 mt-6 mb-2">
        Your choices
      </h2>
      <p>
        You can update profile details in the app. To request account deletion or
        data access, contact support. Some records may be retained where required
        for disputes, refunds, or compliance.
      </p>
    </>
  ),
  refunds: (
    <>
      <p>
        This policy covers wallet deposits, game entry fees, cancelled games, and
        withdrawals on SpinLuck.
      </p>
      <h2 className="text-lg font-semibold text-gray-900 mt-6 mb-2">
        Deposits
      </h2>
      <p>
        Successful Paystack deposits credit your SpinLuck wallet. Chargebacks or
        payment disputes may lead to account suspension until resolved. Incorrect
        or failed payments that never credited the wallet should be raised with
        support and will be checked against Paystack references.
      </p>
      <h2 className="text-lg font-semibold text-gray-900 mt-6 mb-2">
        Game entry fees
      </h2>
      <p>
        Entry fees for completed or in-progress spins are not refundable based on
        game outcome alone. If an administrator cancels a live game, entry fees
        are refunded to players&apos; wallets according to the platform&apos;s
        cancel/refund flow.
      </p>
      <h2 className="text-lg font-semibold text-gray-900 mt-6 mb-2">
        Withdrawals
      </h2>
      <p>
        Withdrawal requests lock the requested amount until an administrator
        approves or rejects them. Approved withdrawals are paid to your saved bank
        details. Rejected withdrawals unlock the amount back to your available
        balance. Processing times depend on admin review and bank settlement.
      </p>
      <h2 className="text-lg font-semibold text-gray-900 mt-6 mb-2">
        Errors & disputes
      </h2>
      <p>
        If you believe a wallet movement or refund is incorrect, contact support
        promptly with your username, transaction reference, and game ID (if any).
        We will investigate logs and payment records before adjusting balances.
      </p>
    </>
  ),
  "fair-play": (
    <>
      <p>
        SpinLuck runs staged spinner games with fixed rules published in each lobby.
        Outcomes are determined by the platform game engine once a lobby starts — not
        by manual admin picks.
      </p>
      <h2 className="text-lg font-semibold text-gray-900 mt-6 mb-2">
        Random draw process
      </h2>
      <p>
        When a game starts, the spinner runs according to the published plan. Smaller
        lobbies use stage rules shown in the game. Mega draws (10,000+ players) use one
        spin to set a draw color, then the platform randomly selects the listed number
        of winners from that color and runner-ups from the other colors. Your color pick
        does not guarantee a prize.
      </p>
      <h2 className="text-lg font-semibold text-gray-900 mt-6 mb-2">
        Wallet & payouts
      </h2>
      <p>
        Deposits and withdrawals are processed through Paystack. Winnings credit your
        in-app wallet; withdrawals are sent to Paystack-verified bank accounts linked
        to your profile name.
      </p>
      <h2 className="text-lg font-semibold text-gray-900 mt-6 mb-2">
        Fair community
      </h2>
      <p>
        One account per person, verified email, and anti-abuse checks on withdrawals
        help keep play fair. Report suspicious activity to support with usernames and
        game IDs.
      </p>
    </>
  ),
};

export default function LegalPage({ kind }) {
  const title = TITLES[kind] || "Legal";
  useDocumentTitle(title);
  const body = CONTENT[kind] || null;
  const isLoggedIn = Boolean(localStorage.getItem("token"));

  return (
    <AuthShell>
      <div className="auth-card bg-white w-full max-w-2xl mx-auto p-8 rounded-3xl shadow-2xl">
        <div className="mb-6">
          <BrandLogo size="md" className="mb-4" />
          <div className="flex items-center justify-between gap-4">
            <h1 className="text-2xl font-bold text-indigo-600">{title}</h1>
            <Link
              to={isLoggedIn ? "/dashboard" : "/login"}
              className="text-sm text-indigo-600 font-semibold hover:underline whitespace-nowrap"
            >
              {isLoggedIn ? "Back to app" : "Back to login"}
            </Link>
          </div>
        </div>

        <div className="text-gray-600 text-sm leading-relaxed space-y-3">
          <p className="text-xs text-gray-400">Last updated: July 2026</p>
          {body}
          <p className="pt-4 border-t border-gray-100 dark:border-slate-600 mt-6">
            Support: <SupportEmailLink variant="footer" />
          </p>
        </div>

        <AuthLegalLinks />
      </div>
    </AuthShell>
  );
}
