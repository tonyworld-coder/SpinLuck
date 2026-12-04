import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Bell } from "lucide-react";
import api from "../api/axios";
import HousePathChips from "./HousePathChips";
import { formatDeadlineLabel } from "../utils/gameHelpers";
import { usePageVisible } from "../hooks/usePageVisible";
import { playNotificationChime, unlockGameAudio } from "../utils/gameSounds";
import { WALLET_NOTIFICATIONS_REFRESH_EVENT } from "../utils/walletBalance";
import { getCachedDuelLobbyColors } from "../utils/duelLobbyColorCache";

function notificationLink(data) {
  if (!data || typeof data !== "object") {
    return null;
  }
  if (data.event === "duel_battle_invite") {
    return "/two-man-spin";
  }
  if (data.game_id) {
    return `/games/${data.game_id}`;
  }
  if (data.event === "push_enable_reminder") {
    return "/profile?tab=account&enablePush=1";
  }
  if (data.action_path === "/profile") {
    return "/profile?tab=account&enablePush=1";
  }
  if (data.action_path) {
    return data.action_path;
  }
  return null;
}

export default function NotificationBell() {
  const location = useLocation();
  const onGamePage = /^\/games\/\d+/.test(location.pathname);
  const pageVisible = usePageVisible();
  const countInFlightRef = useRef(false);
  const rateLimitedUntilRef = useRef(0);
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [ringing, setRinging] = useState(false);
  const prevCountRef = useRef(0);
  const initializedRef = useRef(false);
  const ringTimeoutRef = useRef(null);

  const showBrowserNotificationIfAllowed = async () => {
    try {
      if (!("Notification" in window) || Notification.permission !== "granted") {
        return;
      }

      const res = await api.get("/notifications", {
        params: { per_page: 1, unread_only: 1 },
        timeout: 10000,
      });

      const latest = res.data?.data?.[0];
      const title = latest?.data?.title || "SpinLuck";
      const body = latest?.data?.message || "You have a new update.";

      new Notification(title, { body, tag: "spinluck-alert" });
    } catch {
      // ignore
    }
  };

  const triggerAlert = () => {
    setRinging(true);
    void playNotificationChime();

    if (ringTimeoutRef.current) {
      clearTimeout(ringTimeoutRef.current);
    }

    ringTimeoutRef.current = setTimeout(() => setRinging(false), 2500);
  };

  const fetchCount = async () => {
    if (countInFlightRef.current) {
      return;
    }

    if (Date.now() < rateLimitedUntilRef.current) {
      return;
    }

    countInFlightRef.current = true;

    try {
      const res = await api.get("/notifications/unread-count", { timeout: 15000 });
      const next = Number(res.data?.count ?? 0);

      // Only alert when the unread count actually grows (not on first load).
      if (initializedRef.current && next > prevCountRef.current) {
        triggerAlert();
        showBrowserNotificationIfAllowed();
      }

      initializedRef.current = true;
      prevCountRef.current = next;
      setCount(next);
    } catch (err) {
      if (err.response?.status === 429) {
        rateLimitedUntilRef.current = Date.now() + 60_000;
      }
    } finally {
      countInFlightRef.current = false;
    }
  };

  const fetchNotifications = async () => {
    setLoading(true);

    try {
      const res = await api.get("/notifications", {
        params: { per_page: 15, unread_only: 1 },
      });
      setItems(Array.isArray(res.data?.data) ? res.data.data : []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!pageVisible) {
      return;
    }

    fetchCount();

    const pollMs = onGamePage ? 12000 : 10000;
    const interval = setInterval(fetchCount, pollMs);

    const onFocus = () => {
      fetchCount();
    };
    window.addEventListener("focus", onFocus);
    window.addEventListener(WALLET_NOTIFICATIONS_REFRESH_EVENT, fetchCount);

    return () => {
      window.removeEventListener("focus", onFocus);
      window.removeEventListener(WALLET_NOTIFICATIONS_REFRESH_EVENT, fetchCount);
      clearInterval(interval);
      if (ringTimeoutRef.current) {
        clearTimeout(ringTimeoutRef.current);
      }
    };
  }, [onGamePage, pageVisible]);

  const toggleOpen = async () => {
    unlockGameAudio();
    const next = !open;
    setOpen(next);

    if (next) {
      await fetchNotifications();
    }
  };

  const markAllRead = async () => {
    try {
      await api.post("/notifications/read-all");
      setCount(0);
      prevCountRef.current = 0;
      setItems([]);
    } catch {
      // ignore
    }
  };

  const markRead = async (id) => {
    try {
      await api.post(`/notifications/${id}/read`);
      setCount((c) => {
        const next = Math.max(0, c - 1);
        prevCountRef.current = next;
        return next;
      });
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch {
      // ignore
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={toggleOpen}
        className="relative p-2 rounded-lg hover:bg-gray-100 text-gray-700 cursor-pointer transition-colors"
        aria-label="Notifications"
      >
        <Bell
          size={20}
          className={`transition-transform ${ringing ? "animate-bell-swing text-indigo-600" : ""}`}
        />
        {count > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex items-center justify-center">
            {ringing && (
              <span className="absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75 animate-ping" />
            )}
            <span className="relative min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
              {count > 9 ? "9+" : count}
            </span>
          </span>
        )}
      </button>

      {open && (
        <>
          <button
            type="button"
            className="fixed inset-0 z-40 cursor-default"
            aria-label="Close notifications"
            onClick={() => setOpen(false)}
          />
          <div className="fixed inset-x-4 top-[3.75rem] z-50 max-h-[70vh] overflow-y-auto bg-white rounded-xl shadow-xl border sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80 sm:max-h-96">
            <div className="flex items-center justify-between px-4 py-3 border-b">
              <p className="font-semibold text-sm">Notifications</p>
              {count > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="text-xs text-indigo-600 hover:underline"
                >
                  Mark all read
                </button>
              )}
            </div>

            {loading ? (
              <p className="p-4 text-sm text-gray-500">Loading...</p>
            ) : items.length === 0 ? (
              <p className="p-4 text-sm text-gray-500">You&apos;re all caught up.</p>
            ) : (
              <ul>
                {items.map((item) => {
                  const data = item.data ?? {};
                  const meta = data.meta ?? {};
                  const notifyGameId = data.game_id ?? null;
                  const notifyIsDuel =
                    Boolean(meta.is_duel) ||
                    (notifyGameId != null && Boolean(getCachedDuelLobbyColors(notifyGameId)));
                  const hasPath =
                    (Array.isArray(meta.house_stages) && meta.house_stages.length > 0) ||
                    (meta.house_choices && Object.keys(meta.house_choices).length > 0);

                  const content = (
                    <>
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium text-gray-900">{data.title}</p>
                        {item.created_at && (
                          <time
                            dateTime={item.created_at}
                            className="text-[10px] text-gray-400 whitespace-nowrap shrink-0"
                            title={formatDeadlineLabel(item.created_at)}
                          >
                            {formatDeadlineLabel(item.created_at)}
                          </time>
                        )}
                      </div>
                      <p className="text-xs text-gray-600 mt-1">{data.message}</p>
                      {hasPath && (
                        <HousePathChips
                          houseStages={meta.house_stages}
                          houseChoices={meta.house_choices}
                          housePathLabel={meta.house_path_label}
                          gameId={notifyGameId}
                          game={
                            notifyGameId
                              ? { id: notifyGameId, is_duel: notifyIsDuel }
                              : null
                          }
                          className="mt-2"
                        />
                      )}
                    </>
                  );

                  const href = notificationLink(data);

                  return (
                    <li key={item.id} className="border-b last:border-b-0">
                      <button
                        type="button"
                        onClick={() => {
                          markRead(item.id);
                          if (href) {
                            setOpen(false);
                          }
                        }}
                        className="w-full text-left px-4 py-3 hover:bg-gray-50 bg-indigo-50/50"
                      >
                        {href ? (
                          <Link to={href} className="block" onClick={() => setOpen(false)}>
                            {content}
                            {data.event === "push_enable_reminder" && (
                              <p className="text-xs font-semibold text-indigo-600 mt-2">
                                Enable browser alerts →
                              </p>
                            )}
                          </Link>
                        ) : (
                          content
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
