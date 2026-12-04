import { formatNaira } from "./gameConstants";
import { downloadShareImage, shareImageOnly } from "./gameShareImage";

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

export function winResultLabel(result) {
  return result === "runner_up" ? "Runner-up prize" : "You won";
}

/**
 * @param {{
 *   amount: number;
 *   gameTitle: string;
 *   result?: string;
 *   colorName?: string;
 *   colorHex?: string;
 * }} options
 */
export async function renderWinShareImage(options) {
  const { amount, gameTitle, result = "winner", colorName, colorHex } = options;
  const headline = result === "runner_up" ? "Great result!" : "Congratulations!";
  const prizeLine = winResultLabel(result);

  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d");

  const bg = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
  bg.addColorStop(0, "#064e3b");
  bg.addColorStop(0.4, "#047857");
  bg.addColorStop(1, "#14532d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.globalAlpha = 0.15;
  for (let i = 0; i < 8; i += 1) {
    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.arc(140 + i * 110, 120 + (i % 2) * 60, 36 + (i % 3) * 14, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const panel = { top: 56, padX: 64 };
  const textMaxWidth = WIDTH - panel.padX * 2;

  ctx.fillStyle = "rgba(0,0,0,0.22)";
  roundRect(ctx, panel.top, panel.top, WIDTH - panel.top * 2, HEIGHT - panel.top * 2, 44);
  ctx.fill();

  ctx.textAlign = "center";
  const logoFont = "700 46px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.font = logoFont;
  const logoAscent = ctx.measureText("SpinLuck").actualBoundingBoxAscent || 36;
  ctx.fillStyle = "#ecfdf5";
  ctx.fillText("SpinLuck", WIDTH / 2, panel.top + 20 + logoAscent);

  ctx.fillStyle = "#fde047";
  ctx.font = "800 56px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(headline, WIDTH / 2, 240);

  ctx.fillStyle = "#d1fae5";
  ctx.font = "600 34px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(prizeLine, WIDTH / 2, 300);

  ctx.fillStyle = "#ffffff";
  ctx.font = "800 72px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(formatNaira(amount), WIDTH / 2, 400);

  if (colorHex && colorName) {
    ctx.fillStyle = colorHex;
    ctx.beginPath();
    ctx.arc(WIDTH / 2, 520, 72, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 28px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillText(colorName.toUpperCase(), WIDTH / 2, 528);
  }

  ctx.fillStyle = "#a7f3d0";
  ctx.font = "600 36px system-ui, -apple-system, Segoe UI, sans-serif";
  const titleLines = wrapLines(ctx, gameTitle, textMaxWidth);
  let y = colorHex ? 640 : 480;
  titleLines.forEach((line) => {
    ctx.fillText(line, WIDTH / 2, y);
    y += 44;
  });

  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.font = "500 24px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText("Thanks for playing!", WIDTH / 2, HEIGHT - 96);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("Could not create win share image"));
        }
      },
      "image/png",
      0.92,
    );
  });
}

/** Win shares are image-only (no caption URLs — safer for WhatsApp groups). */
export function buildWinShareMessage() {
  return "";
}

export async function shareWinFlaunt({ blob }) {
  return shareImageOnly(blob, "spinluck-win.png");
}

export { downloadShareImage };
