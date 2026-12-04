import { formatNaira } from "./gameConstants";

/** Headline + player scale for share card / WhatsApp (not prize amounts). */
export function getShareGameHeadline(game) {
  const max = Number(game?.max_players ?? 0);

  if (max >= 10_000) {
    return "SpinLuck Mega Draw";
  }

  return game?.title?.trim() || "SpinLuck Game";
}

export function getShareGamePlayerLine(game) {
  const max = Number(game?.max_players ?? 0);

  if (max >= 1_000_000) {
    return "1 million players · must fill to run";
  }

  if (max >= 10_000) {
    return `${max.toLocaleString()} players · must fill to run`;
  }

  if (max >= 1_000) {
    return `${max.toLocaleString()}-player lobby`;
  }

  if (max > 0) {
    return `${max.toLocaleString()} players max`;
  }

  return null;
}

const WIDTH = 1080;
const HEIGHT = 1080;

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapLines(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = "";

  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }

  if (line) {
    lines.push(line);
  }

  return lines.length ? lines : [""];
}

/**
 * @param {{
 *   colorName: string;
 *   colorHex: string;
 *   gameTitle: string;
 *   gameSubline?: string;
 *   entryFee?: number;
 *   playersJoined?: number;
 *   maxPlayers?: number;
 * }} options
 */
export async function renderGameShareImage(options) {
  const {
    colorName,
    colorHex,
    gameTitle,
    gameSubline,
    entryFee,
    playersJoined,
    maxPlayers,
  } = options;

  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d");

  const bg = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
  bg.addColorStop(0, "#312e81");
  bg.addColorStop(0.45, "#4c1d95");
  bg.addColorStop(1, "#1e1b4b");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.globalAlpha = 0.12;
  for (let i = 0; i < 10; i += 1) {
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(120 + i * 90, 180 + (i % 3) * 40, 48 + (i % 4) * 12, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const panel = { top: 64, bottom: HEIGHT - 64, padX: 72 };
  const textMaxWidth = WIDTH - panel.padX * 2;

  ctx.fillStyle = "rgba(255,255,255,0.08)";
  roundRect(ctx, panel.top, panel.top, WIDTH - panel.top * 2, HEIGHT - panel.top * 2, 48);
  ctx.fill();

  ctx.textAlign = "center";
  const logoFont = "700 48px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.font = logoFont;
  const logoAscent =
    ctx.measureText("SpinLuck").actualBoundingBoxAscent || 38;
  const logoTopInset = 22;
  const logoBaseline = panel.top + logoTopInset + logoAscent;
  ctx.fillStyle = "#e0e7ff";
  ctx.fillText("SpinLuck", WIDTH / 2, logoBaseline);

  const circleR = 168;
  const circleY = 328;
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = 36;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = colorHex;
  ctx.beginPath();
  ctx.arc(WIDTH / 2, circleY, circleR, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = 9;
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.font = "800 52px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(colorName.toUpperCase(), WIDTH / 2, circleY + 16);

  const footerText = "My color for this game";
  ctx.font = "500 22px system-ui, -apple-system, Segoe UI, sans-serif";
  const footerLines = wrapLines(ctx, footerText, textMaxWidth);
  const footerLineHeight = 28;
  const footerBaselineStart = panel.bottom - 52 - (footerLines.length - 1) * footerLineHeight;

  const meta = [];
  if (entryFee != null && entryFee > 0) {
    meta.push(`${formatNaira(entryFee)} entry`);
  }
  if (
    maxPlayers != null &&
    maxPlayers > 0 &&
    playersJoined != null &&
    playersJoined >= 0
  ) {
    meta.push(
      `${Number(playersJoined).toLocaleString()} / ${Number(maxPlayers).toLocaleString()} joined`,
    );
  }

  /** @type {{ font: string, color: string, lines: string[], lineHeight: number }[]} */
  const blocks = [];

  blocks.push({
    font: "700 52px system-ui, -apple-system, Segoe UI, sans-serif",
    color: "#ffffff",
    lines: ["I'm in this color"],
    lineHeight: 56,
  });

  ctx.font = "600 38px system-ui, -apple-system, Segoe UI, sans-serif";
  blocks.push({
    font: "600 38px system-ui, -apple-system, Segoe UI, sans-serif",
    color: "#e0e7ff",
    lines: wrapLines(ctx, gameTitle, textMaxWidth),
    lineHeight: 44,
  });

  if (gameSubline) {
    blocks.push({
      font: "500 30px system-ui, -apple-system, Segoe UI, sans-serif",
      color: "#c4b5fd",
      lines: wrapLines(ctx, gameSubline, textMaxWidth),
      lineHeight: 36,
    });
  }

  if (meta.length) {
    blocks.push({
      font: "500 28px system-ui, -apple-system, Segoe UI, sans-serif",
      color: "#ddd6fe",
      lines: [meta.join(" · ")],
      lineHeight: 34,
    });
  }

  const blockGap = 14;
  let contentHeight = 0;
  blocks.forEach((block, index) => {
    contentHeight += block.lines.length * block.lineHeight;
    if (index < blocks.length - 1) {
      contentHeight += blockGap;
    }
  });

  const detailTop = circleY + circleR + 24;
  const detailBottom = footerBaselineStart - 28;
  const available = detailBottom - detailTop;

  const maxScaleUp = 1.18;
  let scale = 1;
  if (contentHeight > 0 && available > 0) {
    scale = available / contentHeight;
    if (scale > maxScaleUp) {
      scale = maxScaleUp;
    }
    if (scale < 1 && scale > 0.85) {
      scale = Math.max(scale, 0.92);
    }
  }

  let y = detailTop;
  const scaledHeight = contentHeight * scale;
  if (scaledHeight < available) {
    y += (available - scaledHeight) * 0.35;
  }

  blocks.forEach((block, blockIndex) => {
    const lineHeight = block.lineHeight * scale;
    ctx.fillStyle = block.color;
    ctx.font = block.font.replace(/(\d+)px/, (_, size) => {
      return `${Math.max(18, Math.round(Number(size) * scale))}px`;
    });

    block.lines.forEach((line) => {
      y += lineHeight;
      ctx.fillText(line, WIDTH / 2, y);
    });

    if (blockIndex < blocks.length - 1) {
      y += blockGap * scale;
    }
  });

  ctx.fillStyle = "rgba(255,255,255,0.72)";
  ctx.font = "500 22px system-ui, -apple-system, Segoe UI, sans-serif";
  footerLines.forEach((line, i) => {
    ctx.fillText(line, WIDTH / 2, footerBaselineStart + i * footerLineHeight);
  });

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("Could not create share image"));
        }
      },
      "image/png",
      0.92,
    );
  });
}

/** Caption disabled — share cards are image-only (no URLs in WhatsApp text). */
export function buildGameShareMessage() {
  return "";
}

export function downloadShareImage(blob, filename = "spinluck-my-color.png") {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

/** Native / WhatsApp share with PNG only (empty caption). */
export async function shareImageOnly(blob, filename = "spinluck-share.png") {
  const file = new File([blob], filename, { type: "image/png" });

  if (
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    (!navigator.canShare || navigator.canShare({ files: [file] }))
  ) {
    try {
      await navigator.share({ files: [file] });
      return { method: "native" };
    } catch (err) {
      if (err?.name === "AbortError") {
        return { method: "cancelled" };
      }
    }
  }

  downloadShareImage(blob, filename);
  window.open("https://wa.me/", "_blank", "noopener,noreferrer");

  return { method: "whatsapp-download" };
}

export async function shareGameFlaunt({ blob }) {
  return shareImageOnly(blob, "spinluck-my-color.png");
}
