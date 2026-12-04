import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { X } from "lucide-react";
import { isAdmin } from "../utils/gameConstants";

import { notifyOnboardingFinished, ONBOARDING_STORAGE_KEY } from "../utils/sessionUx";

const STEPS = [
  {
    title: "Welcome to SpinLuck",
    body: "Fund your wallet, join a lobby, and watch the spin live with other players.",
  },
  {
    title: "Verify & secure",
    body: "Confirm your email and add a Paystack-verified bank account for withdrawals.",
  },
  {
    title: "Invite friends",
    body: "Share your referral link — cash bonuses for referrals are coming soon!",
  },
];

export default function OnboardingTour() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (isAdmin()) return;
    if (localStorage.getItem(ONBOARDING_STORAGE_KEY)) return;
    setOpen(true);
  }, []);

  if (!open) return null;

  const finish = () => {
    localStorage.setItem(ONBOARDING_STORAGE_KEY, "1");
    setOpen(false);
    notifyOnboardingFinished();
  };

  const current = STEPS[step];
  const isLast = step >= STEPS.length - 1;

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-4 bg-black/45">
      <div className="bg-white dark:bg-slate-800 w-full max-w-md rounded-2xl shadow-2xl p-6 relative">
        <button
          type="button"
          onClick={finish}
          className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
          aria-label="Close tour"
        >
          <X size={20} />
        </button>
        <p className="text-xs font-semibold text-indigo-600 uppercase tracking-wide">
          Step {step + 1} of {STEPS.length}
        </p>
        <h2 className="text-xl font-bold mt-2">{current.title}</h2>
        <p className="text-gray-600 dark:text-slate-300 text-sm mt-2">{current.body}</p>
        <div className="flex gap-2 mt-6">
          {!isLast ? (
            <button
              type="button"
              onClick={() => setStep((s) => s + 1)}
              className="flex-1 bg-indigo-600 text-white py-3 rounded-xl font-semibold"
            >
              Next
            </button>
          ) : (
            <Link
              to="/game-lobby"
              onClick={finish}
              className="flex-1 text-center bg-indigo-600 text-white py-3 rounded-xl font-semibold"
            >
              Explore lobbies
            </Link>
          )}
          <button
            type="button"
            onClick={finish}
            className="px-4 py-3 rounded-xl border text-sm"
          >
            Skip
          </button>
        </div>
      </div>
    </div>
  );
}
