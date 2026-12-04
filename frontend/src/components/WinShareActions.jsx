import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, MessageCircle, Share2 } from "lucide-react";
import { getCelebrationShareHouseVisual } from "../utils/drawResultAcknowledgement";
import { hapticTap } from "../utils/haptics";
import {
  downloadShareImage,
  renderWinShareImage,
  shareWinFlaunt,
} from "../utils/winShareImage";

export default function WinShareActions({
  celebration,
  compact = false,
  onShared,
  className = "",
}) {
  const [previewUrl, setPreviewUrl] = useState(null);
  const [busyAction, setBusyAction] = useState(null);
  const [error, setError] = useState(null);

  const stageOneHouse = getCelebrationShareHouseVisual(celebration);

  const shareContext = useMemo(() => {
    if (!celebration?.amount || !celebration?.game_title) {
      return null;
    }

    return {
      amount: Number(celebration.amount),
      gameTitle: celebration.game_title,
      result: celebration.result || "winner",
      colorName: stageOneHouse?.name,
      colorHex: stageOneHouse?.color,
    };
  }, [celebration, stageOneHouse]);

  const ensureImage = useCallback(async () => {
    if (!shareContext) {
      throw new Error("Missing win share details");
    }

    return renderWinShareImage({
      amount: shareContext.amount,
      gameTitle: shareContext.gameTitle,
      result: shareContext.result,
      colorName: shareContext.colorName,
      colorHex: shareContext.colorHex,
    });
  }, [shareContext]);

  useEffect(() => {
    if (!shareContext) {
      return undefined;
    }

    let cancelled = false;
    let objectUrl = null;

    (async () => {
      try {
        const blob = await renderWinShareImage({
          amount: shareContext.amount,
          gameTitle: shareContext.gameTitle,
          result: shareContext.result,
          colorName: shareContext.colorName,
          colorHex: shareContext.colorHex,
        });

        if (cancelled) {
          return;
        }

        objectUrl = URL.createObjectURL(blob);
        setPreviewUrl((prev) => {
          if (prev) {
            URL.revokeObjectURL(prev);
          }
          return objectUrl;
        });
        setError(null);
      } catch {
        if (!cancelled) {
          setError("Could not build preview");
        }
      }
    })();

    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [shareContext]);

  if (!shareContext) {
    return null;
  }

  const run = async (actionKey, action) => {
    hapticTap();
    setBusyAction(actionKey);
    setError(null);

    try {
      await action();
      onShared?.();
    } catch {
      setError("Share failed — try again");
    } finally {
      setBusyAction(null);
    }
  };

  const btnClass = compact
    ? "win-share-btn inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl transition disabled:opacity-50 disabled:cursor-not-allowed"
    : "win-share-btn inline-flex items-center gap-1.5 text-sm font-semibold px-3 py-2.5 rounded-xl transition disabled:opacity-50 disabled:cursor-not-allowed";

  const btnState = (key) =>
    busyAction === key ? "ring-2 ring-white/50 scale-[0.98]" : busyAction ? "opacity-55" : "";

  return (
    <div className={className}>
      {!compact && previewUrl && (
        <img
          src={previewUrl}
          alt="SpinLuck win share card"
          className="w-full max-w-[220px] mx-auto mb-4 rounded-xl border-2 border-white/25 shadow-lg"
        />
      )}

      <div className={`flex flex-wrap gap-2 ${compact ? "" : "justify-center"}`}>
        <button
          type="button"
          disabled={busyAction !== null}
          onClick={() =>
            run("whatsapp", async () => {
              const blob = await ensureImage();
              await shareWinFlaunt({ blob });
            })
          }
          className={`${btnClass} ${btnState("whatsapp")} bg-green-600 text-white`}
        >
          <MessageCircle size={compact ? 14 : 16} />
          WhatsApp
        </button>

        {typeof navigator !== "undefined" && typeof navigator.share === "function" && (
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() =>
              run("share", async () => {
                const blob = await ensureImage();
                const file = new File([blob], "spinluck-win.png", { type: "image/png" });
                await navigator.share({ files: [file] });
              })
            }
            className={`${btnClass} ${btnState("share")} bg-white/15 text-white`}
          >
            <Share2 size={compact ? 14 : 16} />
            Share
          </button>
        )}

        <button
          type="button"
          disabled={busyAction !== null}
          onClick={() =>
            run("save", async () => {
              const blob = await ensureImage();
              downloadShareImage(blob, "spinluck-win.png");
            })
          }
          className={`${btnClass} ${btnState("save")} bg-white/15 text-white`}
        >
          <Download size={compact ? 14 : 16} />
          Save
        </button>
      </div>

      {!compact && (
        <p className="text-xs text-emerald-100/90 mt-3 text-center max-w-md mx-auto">
          Shares the win card image only — no links in the WhatsApp caption. On desktop, attach the
          saved image if WhatsApp does not pick it up automatically.
        </p>
      )}

      {error && <p className="text-amber-200 text-sm mt-2 text-center">{error}</p>}
    </div>
  );
}
