import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "../utils/motionPreference";
import { playRevealChime } from "../utils/gameSounds";

const DURATION_MS = {
  winner: 2800,
  runner_up: 1800,
  stage_winner: 2800,
  spectator: 1400,
};

const PARTICLE_COUNT = {
  winner: 100,
  runner_up: 36,
  stage_winner: 100,
  spectator: 22,
};

const MAIN_AREA_STYLE = {
  left: "var(--sidebar-width, 260px)",
  right: 0,
  width: "auto",
};

function getSidebarWidth() {
  const value = getComputedStyle(document.documentElement).getPropertyValue("--sidebar-width");

  return parseInt(value, 10) || 260;
}

function getMainAreaSize() {
  const sidebarWidth = getSidebarWidth();

  return {
    width: Math.max(1, window.innerWidth - sidebarWidth),
    height: Math.max(1, window.innerHeight),
  };
}

function sizeCanvas(canvas) {
  const { width, height } = getMainAreaSize();

  canvas.width = width;
  canvas.height = height;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;

  return { width, height };
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function hexToRgb(hex) {
  const normalized = hex.replace("#", "");

  if (normalized.length !== 6) {
    return null;
  }

  return {
    r: parseInt(normalized.slice(0, 2), 16),
    g: parseInt(normalized.slice(2, 4), 16),
    b: parseInt(normalized.slice(4, 6), 16),
  };
}

function buildPalette(accentColor, intensity) {
  const base = [
    "#fbbf24",
    "#f59e0b",
    "#22c55e",
    "#3b82f6",
    "#ec4899",
    "#a855f7",
    "#ffffff",
  ];

  if (accentColor) {
    base.unshift(accentColor);
  }

  if (intensity === "runner_up") {
    return ["#fbbf24", "#fde68a", "#f59e0b", "#fff7ed", accentColor].filter(Boolean);
  }

  if (intensity === "spectator") {
    return [accentColor, "#e5e7eb", "#fbbf24", "#ffffff"].filter(Boolean);
  }

  if (intensity === "stage_winner") {
    return base;
  }

  return base;
}

function createParticles(count, palette, intensity) {
  const spread =
    intensity === "winner" || intensity === "stage_winner" ? 1 : 0.65;
  const originX = 0.5;
  const originY = 0.5;

  return Array.from({ length: count }, () => {
    const angle = randomBetween(0, Math.PI * 2);
    const speed = randomBetween(5, 15) * spread;

    return {
      x: originX + randomBetween(-0.015, 0.015),
      y: originY + randomBetween(-0.015, 0.015),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - randomBetween(1, 4),
      size:
        randomBetween(5, 10) *
        (intensity === "winner" || intensity === "stage_winner" ? 1 : 0.85),
      color: palette[Math.floor(Math.random() * palette.length)],
      rotation: randomBetween(0, Math.PI * 2),
      rotationSpeed: randomBetween(-0.2, 0.2),
      gravity: randomBetween(0.18, 0.32),
      drag: randomBetween(0.985, 0.992),
      shape: Math.random() > 0.5 ? "rect" : "circle",
      life: 1,
      decay: randomBetween(0.008, 0.014),
    };
  });
}

function runConfetti(canvas, intensity, accentColor) {
  const ctx = canvas.getContext("2d");

  if (!ctx) return () => {};

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (reducedMotion) {
    return () => {};
  }

  const palette = buildPalette(accentColor, intensity);
  const particles = createParticles(PARTICLE_COUNT[intensity], palette, intensity);
  const duration = DURATION_MS[intensity];
  let rafId = 0;
  let startedAt = 0;
  let width = 0;
  let height = 0;

  const resize = () => {
    const size = sizeCanvas(canvas);
    width = size.width;
    height = size.height;
  };

  resize();

  const frame = (now) => {
    if (!startedAt) {
      startedAt = now;
    }

    const elapsed = now - startedAt;
    const progress = elapsed / duration;

    ctx.clearRect(0, 0, width, height);

    particles.forEach((particle) => {
      if (particle.life <= 0) return;

      particle.x += particle.vx / width;
      particle.y += particle.vy / height;
      particle.vy += particle.gravity;
      particle.vx *= particle.drag;
      particle.vy *= particle.drag;
      particle.rotation += particle.rotationSpeed;
      particle.life -= particle.decay;

      if (progress > 0.75) {
        particle.life -= 0.02;
      }

      const px = particle.x * width;
      const py = particle.y * height;
      const alpha = Math.max(0, Math.min(1, particle.life));

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(particle.rotation);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = particle.color;

      if (particle.shape === "circle") {
        ctx.beginPath();
        ctx.arc(0, 0, particle.size / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-particle.size / 2, -particle.size / 3, particle.size, particle.size / 1.5);
      }

      ctx.restore();
    });

    if (elapsed < duration) {
      rafId = requestAnimationFrame(frame);
    } else {
      ctx.clearRect(0, 0, width, height);
    }
  };

  const onResize = () => resize();

  window.addEventListener("resize", onResize);
  rafId = requestAnimationFrame(frame);

  return () => {
    cancelAnimationFrame(rafId);
    window.removeEventListener("resize", onResize);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };
}

export default function WinnerCelebration({
  active,
  intensity = "spectator",
  accentColor,
  houseName,
  stageNumber,
  triggerKey,
  showBanner = true,
  layerZIndex = 40,
  onCelebrationStart = null,
}) {
  const canvasRef = useRef(null);
  const lastTriggerRef = useRef(null);
  const lastBannerTriggerRef = useRef(null);
  const [bannerVisible, setBannerVisible] = useState(false);
  const [bannerExiting, setBannerExiting] = useState(false);

  const showBannerType =
    intensity === "winner" ||
    intensity === "runner_up" ||
    intensity === "stage_winner";

  useEffect(() => {
    if (!active || !intensity || !triggerKey) return undefined;

    if (lastTriggerRef.current === triggerKey) return undefined;

    lastTriggerRef.current = triggerKey;

    if (prefersReducedMotion()) return undefined;

    const canvas = canvasRef.current;

    if (!canvas) return undefined;

    let cleanup = () => {};
    const startId = requestAnimationFrame(() => {
      cleanup = runConfetti(canvas, intensity, accentColor) ?? (() => {});
    });

    return () => {
      cancelAnimationFrame(startId);
      cleanup();
    };
  }, [active, intensity, accentColor, triggerKey]);

  useEffect(() => {
    if (!showBanner || !active || !showBannerType || !triggerKey) {
      setBannerVisible(false);
      setBannerExiting(false);
      return undefined;
    }

    if (lastBannerTriggerRef.current === triggerKey) {
      return undefined;
    }

    lastBannerTriggerRef.current = triggerKey;
    onCelebrationStart?.();

    if (intensity === "winner" || intensity === "runner_up" || intensity === "stage_winner") {
      void playRevealChime({ key: `banner-${triggerKey}` });
    }

    const duration = DURATION_MS[intensity] ?? DURATION_MS.winner;
    const fadeLeadMs = 450;

    setBannerVisible(true);
    setBannerExiting(false);

    const fadeTimer = setTimeout(() => {
      setBannerExiting(true);
    }, Math.max(0, duration - fadeLeadMs));

    const hideTimer = setTimeout(() => {
      setBannerVisible(false);
      setBannerExiting(false);
    }, duration);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, [active, intensity, showBanner, showBannerType, triggerKey, onCelebrationStart]);

  if (!active || !intensity) {
    return null;
  }

  const rgb = accentColor ? hexToRgb(accentColor) : null;
  const glow = rgb ? `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.35)` : "rgba(251, 191, 36, 0.35)";

  return (
    <>
      <canvas
        ref={canvasRef}
        className="fixed top-0 pointer-events-none"
        style={{ ...MAIN_AREA_STYLE, zIndex: layerZIndex }}
        aria-hidden
      />

      {showBanner && bannerVisible && showBannerType && (
        <div
          className="fixed top-0 bottom-0 flex items-center justify-center px-4 pointer-events-none"
          style={{ ...MAIN_AREA_STYLE, zIndex: layerZIndex + 10 }}
          role="status"
          aria-live="polite"
        >
          <div
            className={`rounded-2xl px-6 py-4 shadow-2xl border text-center max-w-sm w-full ${
              bannerExiting
                ? "animate-[celebrationFadeOut_0.45s_ease-in_forwards]"
                : "animate-[celebrationPop_0.55s_ease-out]"
            }`}
            style={{
              background: `linear-gradient(135deg, ${glow}, rgba(255,255,255,0.96))`,
              borderColor: accentColor || "#fbbf24",
            }}
          >
            <p className="text-sm font-semibold uppercase tracking-wide text-gray-700">
              {intensity === "stage_winner"
                ? stageNumber
                  ? `Stage ${stageNumber} · winning color`
                  : "Winning color"
                : intensity === "winner"
                  ? "Winner"
                  : "Runner-up"}
            </p>
            <div className="flex items-center justify-center gap-3 mt-2">
              <span
                className="w-10 h-10 rounded-full border-2 border-white shadow"
                style={{ backgroundColor: accentColor || "#fbbf24" }}
              />
              <p className="text-2xl font-bold text-gray-900">{houseName}</p>
            </div>
            <p className="text-sm text-gray-600 mt-2">
              {intensity === "stage_winner"
                ? "Official SpinLuck draw result"
                : intensity === "winner"
                  ? "Congratulations — prize incoming!"
                  : "Nice finish — prize credited to your wallet."}
            </p>
          </div>
        </div>
      )}
    </>
  );
}
