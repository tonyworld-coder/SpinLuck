import { useEffect, useState } from "react";
import { Check, Copy, MessageCircle, Share2, Users } from "lucide-react";
import api from "../api/axios";
import { isAdmin } from "../utils/gameConstants";
import { hapticTap } from "../utils/haptics";

export default function ReferralCard() {
  const [data, setData] = useState(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isAdmin()) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        const res = await api.get("/referral");
        if (!cancelled) setData(res.data);
      } catch {
        if (!cancelled) setData(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  if (isAdmin() || loading || !data) return null;

  const copyLink = async () => {
    hapticTap();
    try {
      await navigator.clipboard.writeText(data.referral_link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const shareWhatsApp = () => {
    hapticTap();
    const url = data.whatsapp_share_url;
    if (url) {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  };

  const shareNative = async () => {
    hapticTap();
    const shareData = {
      title: "Join me on SpinLuck",
      text: "Spin, play, and win — sign up with my link:",
      url: data.referral_link,
    };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch {
        // user cancelled or unsupported payload
      }
    }
    copyLink();
  };

  return (
    <div className="referral-panel bg-gradient-to-br from-indigo-600 to-violet-600 text-white rounded-2xl p-6 mb-8 shadow-lg">
      <div className="flex items-start gap-3">
        <Users className="shrink-0 mt-0.5" size={24} />
        <div className="flex-1 min-w-0">
          <h2 className="text-lg font-bold">Invite friends</h2>
          <p className="text-indigo-100 text-sm mt-1">
            Share your link. When friends join SpinLuck, they&apos;re linked to your account.
          </p>

          {data.referral_bonus_coming_soon && (
            <p className="mt-3 text-sm bg-white/15 border border-white/20 rounded-xl px-3 py-2">
              <span className="font-semibold">Referral bonus — coming soon!</span>
              <span className="block text-indigo-100 text-xs mt-1">
                {data.referral_bonus_message ||
                  "Cash rewards for referrals will launch after we go live with real payouts."}
              </span>
            </p>
          )}

          <p className="text-sm mt-3 font-medium">
            Referrals: <span className="text-white">{data.referrals_count ?? 0}</span>
          </p>
          <div className="mt-4 flex flex-wrap gap-2 items-center">
            <code className="text-xs bg-black/20 px-2 py-1 rounded-lg truncate max-w-full">
              {data.referral_code}
            </code>
            <button
              type="button"
              onClick={copyLink}
              className="inline-flex items-center gap-1.5 text-sm font-semibold bg-white/15 hover:bg-white/25 px-3 py-2 rounded-xl transition"
            >
              {copied ? <Check size={16} /> : <Copy size={16} />}
              {copied ? "Copied" : "Copy link"}
            </button>
            {typeof navigator !== "undefined" && typeof navigator.share === "function" && (
              <button
                type="button"
                onClick={shareNative}
                className="inline-flex items-center gap-1.5 text-sm font-semibold bg-white/15 hover:bg-white/25 px-3 py-2 rounded-xl transition"
              >
                <Share2 size={16} />
                Share
              </button>
            )}
            <button
              type="button"
              onClick={shareWhatsApp}
              className="inline-flex items-center gap-1.5 text-sm font-semibold bg-green-600 hover:bg-green-700 px-3 py-2 rounded-xl transition"
            >
              <MessageCircle size={16} />
              WhatsApp
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
