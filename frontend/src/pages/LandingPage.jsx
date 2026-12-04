import { Link } from "react-router-dom";
import {
  CircleDot,
  Palette,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import BrandLogo from "../components/BrandLogo";
import ThemeToggle from "../components/ThemeToggle";
import SupportEmailLink from "../components/SupportEmailLink";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import {
  getMegaDrawRulesLine,
  getQuickSharedWinRulesLine,
  getRoomLotteryRulesLine,
} from "../utils/gameHelpers";

const STEPS = [
  {
    icon: Palette,
    title: "Pick a color",
    body: "Join an open lobby and stake on a color house. Invite friends to fill faster.",
  },
  {
    icon: CircleDot,
    title: "Watch the live spin",
    body: "When every house is full, a short countdown runs — then the wheel spins once.",
  },
  {
    icon: Wallet,
    title: "Winners paid to wallet",
    body: "Prizes land in your SpinLuck wallet. Withdraw to your bank when you are ready.",
  },
];

const PRIZE_MODELS = [
  {
    badge: "Shared win",
    badgeClass:
      "bg-emerald-100 text-emerald-900 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-100 dark:ring-emerald-800",
    title: "Quick lobbies (10–100 players)",
    rules: getQuickSharedWinRulesLine(),
  },
  {
    badge: "Lucky draw",
    badgeClass:
      "bg-amber-100 text-amber-950 ring-amber-200 dark:bg-amber-950/45 dark:text-amber-100 dark:ring-amber-800",
    title: "Room & growth (250–5,000 players)",
    rules: getRoomLotteryRulesLine({ max_players: 1000, winner_count: 10, stages: 1, runner_up_count: 0 }),
  },
  {
    badge: "Mega draw",
    badgeClass:
      "bg-violet-100 text-violet-950 ring-violet-200 dark:bg-violet-950/45 dark:text-violet-100 dark:ring-violet-800",
    title: "Mega events (10,000+ players)",
    rules: getMegaDrawRulesLine({ max_players: 10_000, winner_count: 100, runner_up_count: 900, stages: 1 }),
  },
];

export default function LandingPage() {
  useDocumentTitle(null);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-gray-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="auth-shell relative overflow-hidden">
        <div className="absolute top-4 right-4 z-20 sm:top-6 sm:right-6">
          <ThemeToggle variant="auth" />
        </div>
        <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 pt-8 pb-16 sm:pb-20">
          <nav className="flex flex-wrap items-center justify-between gap-4 mb-12 sm:mb-16">
            <Link to="/" className="inline-flex" aria-label="SpinLuck home">
              <BrandLogo size="md" tone="white" />
            </Link>
            <div className="flex items-center gap-2 sm:gap-3">
              <Link
                to="/login"
                className="rounded-xl px-4 py-2 text-sm font-semibold text-white/95 ring-1 ring-white/30 hover:bg-white/10 transition-colors"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="rounded-xl px-4 py-2 text-sm font-semibold bg-white text-indigo-700 hover:bg-indigo-50 transition-colors shadow-sm"
              >
                Create account
              </Link>
            </div>
          </nav>

          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white/90 ring-1 ring-white/20 mb-4">
              <Sparkles className="w-3.5 h-3.5" aria-hidden />
              Live color lobbies · real wallet payouts
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white tracking-tight leading-tight">
              Pick your color. Fill the lobby. Spin for prizes.
            </h1>
            <p className="mt-4 text-base sm:text-lg text-indigo-100/95 leading-relaxed max-w-xl">
              SpinLuck is a social draw game — join open lobbies, watch the wheel with other
              players, and win when the rules say you win. Different lobby sizes use different
              prize models, always explained before you play.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/register"
                className="inline-flex items-center justify-center rounded-xl bg-white px-6 py-3 text-sm font-semibold text-indigo-700 shadow-md hover:bg-indigo-50 transition-colors"
              >
                Get started free
              </Link>
              <Link
                to="/fair-play"
                className="inline-flex items-center justify-center rounded-xl px-6 py-3 text-sm font-semibold text-white ring-1 ring-white/35 hover:bg-white/10 transition-colors"
              >
                How fairness works
              </Link>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="max-w-5xl mx-auto px-4 sm:px-6 py-14 sm:py-16">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">How it works</h2>
          <p className="mt-2 text-gray-600 dark:text-slate-300 max-w-2xl">
            Three steps from signup to payout. Stakes and prize pools depend on the lobby you
            join.
          </p>
          <ol className="mt-8 grid gap-6 sm:grid-cols-3">
            {STEPS.map((step, index) => {
              const Icon = step.icon;

              return (
                <li
                  key={step.title}
                  className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 text-indigo-700 text-sm font-bold dark:bg-indigo-950 dark:text-indigo-200">
                    {index + 1}
                  </span>
                  <Icon className="w-6 h-6 text-indigo-600 dark:text-indigo-400 mt-4" aria-hidden />
                  <h3 className="mt-2 font-semibold text-gray-900 dark:text-white">{step.title}</h3>
                  <p className="mt-2 text-sm text-gray-600 dark:text-slate-300 leading-relaxed">
                    {step.body}
                  </p>
                </li>
              );
            })}
          </ol>
        </section>

        <section className="border-y border-gray-200 bg-white dark:border-slate-800 dark:bg-slate-900/50">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-14 sm:py-16">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-7 h-7 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                  Know the prize model before you join
                </h2>
                <p className="mt-2 text-gray-600 dark:text-slate-300 max-w-2xl">
                  Quick games are not the same as mega events. We label every lobby so you are
                  never surprised when your color wins but a random draw picks the paid seats.
                </p>
              </div>
            </div>
            <ul className="mt-8 grid gap-5 lg:grid-cols-3">
              {PRIZE_MODELS.map((model) => (
                <li
                  key={model.badge}
                  className="rounded-2xl border border-gray-200 p-5 dark:border-slate-600 dark:bg-slate-900"
                >
                  <span
                    className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${model.badgeClass}`}
                  >
                    {model.badge}
                  </span>
                  <h3 className="mt-3 font-semibold text-gray-900 dark:text-white">{model.title}</h3>
                  <p className="mt-2 text-sm text-gray-600 dark:text-slate-300 leading-relaxed">
                    {model.rules}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="max-w-5xl mx-auto px-4 sm:px-6 py-14 sm:py-16">
          <div className="rounded-2xl bg-indigo-600 px-6 py-10 sm:px-10 sm:py-12 text-center dark:bg-indigo-700">
            <Users className="w-10 h-10 text-indigo-200 mx-auto mb-4" aria-hidden />
            <h2 className="text-2xl font-bold text-white">Ready to play?</h2>
            <p className="mt-2 text-indigo-100 max-w-lg mx-auto">
              Create an account, fund your wallet, and open the Game lobby to join the next draw.
              Try the instant 2-Players Game when you want a quick head-to-head spin.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link
                to="/register"
                className="inline-flex rounded-xl bg-white px-6 py-3 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 transition-colors"
              >
                Create account
              </Link>
              <Link
                to="/login"
                className="inline-flex rounded-xl px-6 py-3 text-sm font-semibold text-white ring-1 ring-white/40 hover:bg-white/10 transition-colors"
              >
                I already have an account
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-gray-200 bg-white dark:border-slate-800 dark:bg-slate-900 px-4 py-8">
        <div className="max-w-5xl mx-auto text-center text-xs text-gray-500 dark:text-slate-400 space-y-2">
          <p>
            Need help? <SupportEmailLink className="text-xs" />
          </p>
          <p className="space-x-2">
            <Link to="/terms" className="hover:text-indigo-600 hover:underline dark:hover:text-indigo-400">
              Terms
            </Link>
            <span>·</span>
            <Link to="/privacy" className="hover:text-indigo-600 hover:underline dark:hover:text-indigo-400">
              Privacy
            </Link>
            <span>·</span>
            <Link to="/refunds" className="hover:text-indigo-600 hover:underline dark:hover:text-indigo-400">
              Refunds
            </Link>
            <span>·</span>
            <Link to="/fair-play" className="hover:text-indigo-600 hover:underline dark:hover:text-indigo-400">
              Fair play
            </Link>
          </p>
          <p className="text-gray-400 dark:text-slate-500">© {new Date().getFullYear()} SpinLuck</p>
        </div>
      </footer>
    </div>
  );
}
