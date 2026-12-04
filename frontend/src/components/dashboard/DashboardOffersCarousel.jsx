import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, Compass, Heart, Sparkles } from "lucide-react";
import api from "../../api/axios";
import { formatNaira } from "../../utils/gameConstants";
import {
  ALLOWED_GAME_ENTRY_FEES,
  DEFAULT_GAME_ENTRY_FEE,
  getPlanPrizeBreakdown,
} from "../../utils/gameHelpers";

const MEGA_TARGET = 1_000_000;
const AUTO_ADVANCE_MS = 8000;

const SLIDE_KEYS = ["mega_1m", "stake_scales", "play_community", "browse_lobby"];

function formatPlayers(n) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1)}M`;
  if (n >= 1_000) return `${Math.round(n / 1000)}K`;
  return String(n);
}

/** Compact love count — no upper cap; 1M+ shown as 1M, 2.5M, etc. */
function formatLoveCount(count) {
  const n = Number(count) || 0;

  if (n >= 1_000_000_000) {
    const b = n / 1_000_000_000;

    return `${b % 1 === 0 ? b.toFixed(0) : b.toFixed(1)}B`;
  }

  if (n >= 1_000_000) {
    const m = n / 1_000_000;

    return `${m % 1 === 0 ? m.toFixed(0) : m.toFixed(1)}M`;
  }

  if (n >= 10_000) {
    const k = n / 1_000;

    return `${k % 1 === 0 ? k.toFixed(0) : k.toFixed(1)}K`;
  }

  return n.toLocaleString();
}

function LoveVoteButton({ featureKey, loved, count, loading, onToggle }) {
  const n = Number(count) || 0;

  return (
    <button
      type="button"
      disabled={loading}
      onClick={() => onToggle(featureKey)}
      className={`inline-flex items-center gap-2 mt-3 rounded-full px-4 py-2 text-sm font-semibold transition disabled:opacity-60 ring-2 ring-white/70 ${
        loved ? "tonyworld-love-vote-btn--active" : "tonyworld-love-vote-btn--idle hover:bg-white/25"
      }`}
    >
      <Heart
        size={16}
        className={loved ? "fill-violet-700 text-violet-700 shrink-0" : "shrink-0"}
      />
      <span>{loved ? "You love this" : "Love this"}</span>
      {n > 0 && (
        <span
          title={`${n.toLocaleString()} loves`}
          className={`tonyworld-love-count text-center ${
            loved ? "tonyworld-love-count--active" : "tonyworld-love-count--idle"
          }`}
        >
          {formatLoveCount(n)}
        </span>
      )}
    </button>
  );
}

export default function DashboardOffersCarousel({ communityPlayers = 0 }) {
  const [plans, setPlans] = useState([]);
  const [stake, setStake] = useState(DEFAULT_GAME_ENTRY_FEE);
  const [slide, setSlide] = useState(0);
  const [autoPausedUntil, setAutoPausedUntil] = useState(0);
  const [loveCounts, setLoveCounts] = useState({});
  const [loveMine, setLoveMine] = useState([]);
  const [loveLoading, setLoveLoading] = useState(null);
  const slideCount = SLIDE_KEYS.length;
  const resumeTimerRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await api.get("/game-plans");
        const raw = res.data;
        const list = Array.isArray(raw) ? raw : raw?.plans ?? [];
        if (!cancelled) setPlans(list);
      } catch {
        if (!cancelled) setPlans([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const loadLoves = useCallback(async () => {
    try {
      const res = await api.get("/dashboard/feature-loves");
      setLoveCounts(res.data?.counts ?? {});
      setLoveMine(Array.isArray(res.data?.mine) ? res.data.mine : []);
    } catch {
      setLoveCounts({});
      setLoveMine([]);
    }
  }, []);

  useEffect(() => {
    loadLoves();
  }, [loadLoves]);

  const megaPlan = useMemo(
    () => (plans ?? []).find((p) => Number(p.max_players) === MEGA_TARGET),
    [plans],
  );
  const megaBreakdown = megaPlan ? getPlanPrizeBreakdown(megaPlan, stake) : null;
  const megaAtMin = megaPlan ? getPlanPrizeBreakdown(megaPlan, 100) : null;
  const megaAtMax = megaPlan ? getPlanPrizeBreakdown(megaPlan, 1000) : null;
  const progressPct = Math.min(100, (Number(communityPlayers) / MEGA_TARGET) * 100);

  const go = useCallback(
    (delta) => {
      setSlide((s) => (s + delta + slideCount) % slideCount);
    },
    [slideCount],
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      if (Date.now() < autoPausedUntil) {
        return;
      }
      go(1);
    }, AUTO_ADVANCE_MS);

    return () => window.clearInterval(id);
  }, [autoPausedUntil, go]);

  useEffect(() => {
    return () => {
      if (resumeTimerRef.current) {
        window.clearTimeout(resumeTimerRef.current);
      }
    };
  }, []);

  const pauseBriefly = () => {
    setAutoPausedUntil(Date.now() + AUTO_ADVANCE_MS * 2);
    if (resumeTimerRef.current) {
      window.clearTimeout(resumeTimerRef.current);
    }
    resumeTimerRef.current = window.setTimeout(() => {
      setAutoPausedUntil(0);
      resumeTimerRef.current = null;
    }, AUTO_ADVANCE_MS * 2);
  };

  const handleManualNav = (delta) => {
    pauseBriefly();
    go(delta);
  };

  const handleDot = (index) => {
    pauseBriefly();
    setSlide(index);
  };

  const toggleLove = async (featureKey) => {
    setLoveLoading(featureKey);
    try {
      const res = await api.post("/dashboard/feature-loves/toggle", {
        feature_key: featureKey,
      });
      const { loved, count, feature_key: key } = res.data ?? {};
      setLoveCounts((prev) => ({ ...prev, [key]: count }));
      setLoveMine((prev) => {
        const set = new Set(prev);
        if (loved) {
          set.add(key);
        } else {
          set.delete(key);
        }
        return [...set];
      });
    } catch {
      await loadLoves();
    } finally {
      setLoveLoading(null);
    }
  };

  const isLoved = (key) => loveMine.includes(key);
  const countFor = (key) => Number(loveCounts[key] ?? 0);

  return (
    <section className="tonyworld-section-card overflow-hidden">
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-bold text-gray-900 dark:text-white">Fun facts &amp; prizes</h2>
        <span className="text-xs text-gray-500 dark:text-slate-400">
          {slide + 1} / {slideCount}
        </span>
      </div>

      <div className="tonyworld-offers-viewport">
        <div
          className="tonyworld-offers-track"
          style={{ transform: `translate3d(-${slide * 100}%, 0, 0)` }}
          aria-live="polite"
        >
          <div className="tonyworld-offer-slide">
            <div
              className="tonyworld-offer-inner text-white min-h-[220px]"
              style={{
                background: "linear-gradient(135deg, #7c3aed 0%, #4f46e5 100%)",
              }}
            >
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-violet-100 mb-1">
                  <Sparkles size={14} /> Fun fact!
                </p>
                <p className="font-bold text-lg leading-snug">
                  Road to {formatPlayers(MEGA_TARGET)} players
                </p>
                {megaBreakdown ? (
                  <p className="text-sm text-violet-50 mt-2 leading-relaxed">
                    Did you know? In a full {formatPlayers(MEGA_TARGET)}-player game,{" "}
                    <strong>{megaBreakdown.winnerCount} winners</strong> can take{" "}
                    <strong>{formatNaira(megaBreakdown.winnerEach)}</strong> each, and{" "}
                    <strong>{megaBreakdown.runnerUpCount} runner-ups</strong> can win{" "}
                    <strong>{formatNaira(megaBreakdown.runnerEach)}</strong> — depending on stake.
                  </p>
                ) : (
                  <p className="text-sm text-violet-50 mt-2 leading-relaxed">
                    Prize pools grow with every player and stake. The higher the stake, the bigger
                    each winner and runner-up payout.
                  </p>
                )}
                <div className="flex flex-wrap gap-2 mt-3">
                  {ALLOWED_GAME_ENTRY_FEES.map((fee) => (
                    <button
                      key={fee}
                      type="button"
                      onClick={() => setStake(fee)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold border ${
                        stake === fee
                          ? "bg-white text-violet-700 border-white"
                          : "border-white/40 text-white"
                      }`}
                    >
                      {formatNaira(fee)}
                    </button>
                  ))}
                </div>
                <div className="h-2 rounded-full bg-white/20 mt-3 overflow-hidden">
                  <div
                    className="h-full bg-white rounded-full transition-all"
                    style={{ width: `${Math.max(progressPct, 3)}%` }}
                  />
                </div>
                <p className="text-[11px] text-violet-100/90 mt-1">
                  {formatPlayers(communityPlayers)} signed up · every signup counts toward the mega
                  draw
                </p>
              </div>
              <LoveVoteButton
                featureKey="mega_1m"
                loved={isLoved("mega_1m")}
                count={countFor("mega_1m")}
                loading={loveLoading === "mega_1m"}
                onToggle={toggleLove}
              />
            </div>
          </div>

          <div className="tonyworld-offer-slide">
            <div
              className="tonyworld-offer-inner text-white min-h-[220px]"
              style={{
                background: "linear-gradient(135deg, #059669 0%, #0d9488 100%)",
              }}
            >
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-emerald-100 mb-1">
                  <Sparkles size={14} /> Fun fact!
                </p>
                <p className="font-bold text-lg leading-snug">Higher stake, higher win</p>
                <p className="text-sm text-emerald-50 mt-2 leading-relaxed">
                  The same mega draw scales with your entry. At {formatNaira(100)} stake vs{" "}
                  {formatNaira(1000)}, winner and runner-up prizes move up together — more skin in
                  the game, more on the table.
                </p>
                {megaAtMin && megaAtMax && (
                  <ul className="text-xs text-emerald-50/95 mt-3 space-y-1.5">
                    <li>
                      <strong>{formatNaira(100)}</strong>: {megaAtMin.winnerCount} ×{" "}
                      {formatNaira(megaAtMin.winnerEach)}
                      {Number(megaAtMin.runnerUpCount) > 0 &&
                        ` · ${megaAtMin.runnerUpCount} × ${formatNaira(megaAtMin.runnerEach)}`}
                    </li>
                    <li>
                      <strong>{formatNaira(1000)}</strong>: {megaAtMax.winnerCount} ×{" "}
                      {formatNaira(megaAtMax.winnerEach)}
                      {Number(megaAtMax.runnerUpCount) > 0 &&
                        ` · ${megaAtMax.runnerUpCount} × ${formatNaira(megaAtMax.runnerEach)}`}
                    </li>
                  </ul>
                )}
              </div>
              <LoveVoteButton
                featureKey="stake_scales"
                loved={isLoved("stake_scales")}
                count={countFor("stake_scales")}
                loading={loveLoading === "stake_scales"}
                onToggle={toggleLove}
              />
            </div>
          </div>

          <div className="tonyworld-offer-slide">
            <div
              className="tonyworld-offer-inner text-white min-h-[220px]"
              style={{
                background: "linear-gradient(135deg, #db2777 0%, #9333ea 100%)",
              }}
            >
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-pink-100 mb-1">
                  <Sparkles size={14} /> Fun fact!
                </p>
                <p className="font-bold text-lg leading-snug">Players win every day</p>
                <p className="text-sm text-pink-50 mt-2 leading-relaxed">
                  From quick 2-player duels to massive color draws, one spin can change your day.
                  Pick your color, join when the lobby feels right, and spin with the community.
                </p>
              </div>
              <LoveVoteButton
                featureKey="play_community"
                loved={isLoved("play_community")}
                count={countFor("play_community")}
                loading={loveLoading === "play_community"}
                onToggle={toggleLove}
              />
            </div>
          </div>

          <div className="tonyworld-offer-slide">
            <div
              className="tonyworld-offer-inner text-white min-h-[220px]"
              style={{
                background: "linear-gradient(135deg, #0f766e 0%, #0369a1 100%)",
              }}
            >
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-teal-100 mb-1">
                  <Compass size={14} /> When you&apos;re ready
                </p>
                <p className="font-bold text-lg leading-snug">Browse at your own pace</p>
                <p className="text-sm text-teal-50 mt-2 leading-relaxed">
                  No rush — open the lobby to see live games, stakes, and open seats. Jump in only
                  when a draw feels right for you.
                </p>
              </div>
              <Link
                to="/game-lobby"
                className="inline-flex mt-3 self-start rounded-full border-2 border-white/70 text-white text-sm font-semibold px-4 py-2 hover:bg-white/15 transition"
              >
                Browse live lobbies
              </Link>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => handleManualNav(-1)}
          className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/20 text-white flex items-center justify-center"
          aria-label="Previous slide"
        >
          <ChevronLeft size={18} />
        </button>
        <button
          type="button"
          onClick={() => handleManualNav(1)}
          className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/20 text-white flex items-center justify-center"
          aria-label="Next slide"
        >
          <ChevronRight size={18} />
        </button>
      </div>

      <div className="flex justify-center gap-1.5 mt-3">
        {Array.from({ length: slideCount }).map((_, i) => (
          <button
            key={SLIDE_KEYS[i]}
            type="button"
            aria-label={`Go to slide ${i + 1}`}
            aria-current={i === slide ? "true" : undefined}
            onClick={() => handleDot(i)}
            className={`h-1.5 rounded-full transition-all ${
              i === slide ? "w-5 bg-violet-600" : "w-1.5 bg-gray-300 dark:bg-slate-600"
            }`}
          />
        ))}
      </div>
      <p className="text-center text-[11px] text-gray-400 dark:text-slate-500 mt-2">
        Slides rotate automatically · tap Love to tell us what excites you
      </p>
      <p className="text-center mt-2">
        <Link
          to="/game-lobby"
          className="text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
        >
          Browse lobbies when you&apos;re ready →
        </Link>
      </p>
    </section>
  );
}
