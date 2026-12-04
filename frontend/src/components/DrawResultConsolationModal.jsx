import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { Sparkles } from "lucide-react";
import { getLoginAcknowledgementCopy } from "../utils/drawResultAcknowledgement";
import { isDuelGame } from "../utils/gameHelpers";
import { hapticTap } from "../utils/haptics";

export default function DrawResultConsolationModal({
  celebration,
  dismissing,
  onDismiss,
}) {
  const openedRef = useRef(null);

  useEffect(() => {
    if (!celebration?.id || openedRef.current === celebration.id) {
      return;
    }

    openedRef.current = celebration.id;
    hapticTap();
  }, [celebration?.id]);

  if (!celebration) {
    return null;
  }

  const { headline, body } = getLoginAcknowledgementCopy(celebration);

  const duel = isDuelGame(celebration);
  const nextGamePath = duel ? "/two-man-spin" : "/game-lobby";
  const nextGameLabel = duel ? "Play 2-Players Game" : "Find next game";

  const goToLobby = () => {
    if (!dismissing) {
      onDismiss();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="draw-consolation-title"
    >
      <div className="w-full max-w-md rounded-3xl overflow-hidden shadow-2xl bg-gradient-to-br from-slate-700 via-slate-800 to-slate-900 text-white animate-celebration-pop">
        <div className="px-6 pt-8 pb-6 text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-white/10 border border-white/20 mb-4">
            <Sparkles className="text-slate-200" size={32} />
          </div>

          <h2 id="draw-consolation-title" className="text-2xl font-bold tracking-tight">
            {headline}
          </h2>
          <p className="text-slate-200 mt-4 text-sm leading-relaxed">{body}</p>
        </div>

        <div className="bg-black/20 px-6 py-5 border-t border-white/10 space-y-3">
          <Link
            to={nextGamePath}
            onClick={goToLobby}
            className="celebration-cta-light block w-full py-3 rounded-xl text-sm font-semibold text-center transition"
          >
            {nextGameLabel}
          </Link>
          <button
            type="button"
            disabled={dismissing}
            onClick={onDismiss}
            className="w-full py-3.5 rounded-xl text-sm font-semibold text-center border-2 border-white/25 bg-white/10 text-white shadow-md transition enabled:hover:bg-white enabled:hover:text-slate-900 enabled:active:scale-[0.99] disabled:opacity-60"
          >
            {dismissing ? "Saving…" : "Got it"}
          </button>
        </div>
      </div>
    </div>
  );
}
