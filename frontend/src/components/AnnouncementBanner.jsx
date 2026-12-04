import { useEffect, useState } from "react";
import { X } from "lucide-react";
import api from "../api/axios";

const toneClass = {
  info: "announcement-banner announcement-banner--info",
  success: "announcement-banner announcement-banner--success",
  warning: "announcement-banner announcement-banner--warning",
};

function dismissKey(id) {
  return `spinluck-announcement-dismiss-${id}`;
}

export default function AnnouncementBanner() {
  const [announcement, setAnnouncement] = useState(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const res = await api.get("/announcements/active");
        const item = res.data?.announcement;

        if (!item || cancelled) return;

        const dismissed = localStorage.getItem(dismissKey(item.id));

        if (!dismissed) {
          setAnnouncement(item);
          setVisible(true);
        }
      } catch {
        // Non-blocking
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  if (!visible || !announcement) return null;

  const dismiss = () => {
    localStorage.setItem(dismissKey(announcement.id), "1");
    setVisible(false);
  };

  const tone = toneClass[announcement.tone] ?? toneClass.info;

  return (
    <div className={`${tone} mb-4 rounded-xl px-4 py-3 flex gap-3 items-start`} role="status">
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-sm">{announcement.title}</p>
        <p className="text-sm mt-0.5 opacity-95 whitespace-pre-wrap">{announcement.body}</p>
      </div>
      <button
        type="button"
        onClick={dismiss}
        className="announcement-banner-dismiss shrink-0 p-1 rounded-lg"
        aria-label="Dismiss announcement"
      >
        <X size={18} />
      </button>
    </div>
  );
}
