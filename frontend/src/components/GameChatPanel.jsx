import { useCallback, useEffect, useRef, useState } from "react";
import { MessageCircle, Send } from "lucide-react";
import api from "../api/axios";
import ChatAvatar from "./ChatAvatar";
import { usePageVisible } from "../hooks/usePageVisible";
import {
  buildChatTimelineItems,
  formatChatDaySeparator,
  formatChatMessageTime,
} from "../utils/chatDateLabels";
import { hapticSuccess, hapticTap } from "../utils/haptics";

const ACTIVE_STATUSES = ["lobby_open", "countdown", "starting", "running"];

const QUICK_PHRASES = ["GL everyone! 🍀", "Let's go! 🔥", "Good luck!", "Who's winning? 😄"];

const DEFAULT_REACTIONS = ["🔥", "👏", "😂", "🎉", "💪", "🍀"];

const LONG_PRESS_MS = 450;

function displayName(user) {
  if (!user) return "Player";

  return user.username || user.name || "Player";
}

/** WhatsApp-style: one count per emoji, not one total for all emojis. */
function sortedReactionRows(reactions) {
  if (!reactions?.length) {
    return [];
  }

  return [...reactions].sort((a, b) => {
    const byTotal = Number(b.total || 0) - Number(a.total || 0);

    if (byTotal !== 0) {
      return byTotal;
    }

    return String(a.emoji).localeCompare(String(b.emoji));
  });
}

function longPressHandlers(onLongPress) {
  let timer = null;

  const clear = () => {
    if (timer) {
      window.clearTimeout(timer);
      timer = null;
    }
  };

  const start = () => {
    clear();
    timer = window.setTimeout(() => {
      timer = null;
      onLongPress();
    }, LONG_PRESS_MS);
  };

  return {
    onTouchStart: start,
    onTouchEnd: clear,
    onTouchMove: clear,
    onTouchCancel: clear,
    onMouseDown: start,
    onMouseUp: clear,
    onMouseLeave: clear,
    onContextMenu: (event) => {
      event.preventDefault();
      onLongPress();
    },
  };
}

function ReactionPicker({ emojis, messageId, reactingId, onPick, align = "left" }) {
  return (
    <div
      className={`absolute z-20 bottom-full mb-1 flex items-center gap-0.5 rounded-full border border-gray-600/80 bg-[#233138] px-2 py-1.5 shadow-xl ${
        align === "right" ? "right-0" : "left-0"
      }`}
      role="toolbar"
      aria-label="React to message"
    >
      {emojis.map((emoji) => (
        <button
          key={emoji}
          type="button"
          disabled={reactingId === messageId}
          className="text-[1.35rem] leading-none p-1 rounded-full hover:bg-white/10 active:scale-110 transition disabled:opacity-50"
          onClick={() => onPick(messageId, emoji)}
        >
          {emoji}
        </button>
      ))}
    </div>
  );
}

export default function GameChatPanel({ gameId, gameStatus, enabled, currentUserId }) {
  const pageVisible = usePageVisible();
  const [messages, setMessages] = useState([]);
  const [canPost, setCanPost] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(true);
  const [loading, setLoading] = useState(true);
  const [allowedReactions, setAllowedReactions] = useState(DEFAULT_REACTIONS);
  const [reactingId, setReactingId] = useState(null);
  const [reactPickerFor, setReactPickerFor] = useState(null);
  /** Re-render day labels (Today / Yesterday) when the calendar day changes. */
  const [dateTick, setDateTick] = useState(() => Date.now());

  const listRef = useRef(null);
  const lastIdRef = useRef(0);
  const reactionSinceRef = useRef(null);
  const pollInFlightRef = useRef(false);
  const shouldStickToBottomRef = useRef(true);

  const readOnly = !ACTIVE_STATUSES.includes(gameStatus);
  const isFinished = gameStatus === "completed" || gameStatus === "cancelled";

  const scrollToBottom = useCallback((behavior = "smooth") => {
    const list = listRef.current;

    if (!list) return;

    list.scrollTo({ top: list.scrollHeight, behavior });
  }, []);

  const mergeMessages = useCallback((incoming) => {
    if (!Array.isArray(incoming) || incoming.length === 0) return;

    setMessages((prev) => {
      const byId = new Map(prev.map((message) => [message.id, message]));

      incoming.forEach((message) => {
        byId.set(message.id, message);
      });

      const merged = Array.from(byId.values()).sort((a, b) => a.id - b.id);
      lastIdRef.current = merged[merged.length - 1]?.id ?? lastIdRef.current;

      return merged;
    });
  }, []);

  const fetchMessages = useCallback(
    async ({ initial = false } = {}) => {
      if (!enabled || !gameId || pollInFlightRef.current) return;

      pollInFlightRef.current = true;

      try {
        const params = initial ? {} : { after_id: lastIdRef.current };

        if (!initial && reactionSinceRef.current) {
          params.reaction_since = reactionSinceRef.current;
        }

        const res = await api.get(`/games/${gameId}/chat`, {
          params,
          timeout: 15000,
          headers: { "X-SpinLuck-Poll": "1" },
        });

        if (res.data?.server_time) {
          reactionSinceRef.current = res.data.server_time;
        }

        setCanPost(Boolean(res.data?.can_post));
        if (Array.isArray(res.data?.allowed_reactions)) {
          setAllowedReactions(res.data.allowed_reactions);
        }
        mergeMessages(res.data?.messages ?? []);
        setError("");
      } catch (err) {
        if (err.response?.status !== 403) {
          console.error(err);
        }
      } finally {
        pollInFlightRef.current = false;
        setLoading(false);

        if (initial || shouldStickToBottomRef.current) {
          requestAnimationFrame(() => scrollToBottom(initial ? "auto" : "smooth"));
        }
      }
    },
    [enabled, gameId, mergeMessages, scrollToBottom],
  );

  useEffect(() => {
    if (!enabled || !gameId) return;

    lastIdRef.current = 0;
    reactionSinceRef.current = null;
    setMessages([]);
    setDraft("");
    setError("");
    setLoading(true);
    fetchMessages({ initial: true });
  }, [enabled, gameId, fetchMessages]);

  useEffect(() => {
    if (!enabled || !gameId || !pageVisible || isFinished) return;

    const interval = setInterval(() => fetchMessages(), 3000);

    return () => clearInterval(interval);
  }, [enabled, gameId, pageVisible, isFinished, fetchMessages]);

  useEffect(() => {
    setCanPost(ACTIVE_STATUSES.includes(gameStatus));
  }, [gameStatus]);

  useEffect(() => {
    if (!expanded) {
      return undefined;
    }

    const interval = setInterval(() => {
      setDateTick(Date.now());
    }, 60_000);

    return () => clearInterval(interval);
  }, [expanded]);

  useEffect(() => {
    if (reactPickerFor == null) {
      return undefined;
    }

    const close = (event) => {
      const target = event.target;
      if (target instanceof Element && target.closest(`[data-chat-message="${reactPickerFor}"]`)) {
        return;
      }
      setReactPickerFor(null);
    };

    document.addEventListener("pointerdown", close);

    return () => document.removeEventListener("pointerdown", close);
  }, [reactPickerFor]);

  const handleListScroll = () => {
    const list = listRef.current;

    if (!list) return;

    const distanceFromBottom = list.scrollHeight - list.scrollTop - list.clientHeight;
    shouldStickToBottomRef.current = distanceFromBottom < 48;
  };

  const sendMessage = async (event) => {
    event.preventDefault();

    const body = draft.trim();

    if (!body || !canPost || sending) return;

    setSending(true);
    setError("");

    try {
      const res = await api.post(`/games/${gameId}/chat`, { body });
      setDraft("");
      mergeMessages([res.data?.message].filter(Boolean));
      hapticSuccess();
      shouldStickToBottomRef.current = true;
      requestAnimationFrame(() => scrollToBottom());
    } catch (err) {
      setError(err.response?.data?.message || "Could not send message.");
    } finally {
      setSending(false);
    }
  };

  const sendPhrase = (phrase) => {
    setDraft(phrase);
  };

  const toggleReaction = async (messageId, emoji) => {
    if (reactingId || readOnly) return;

    setReactingId(messageId);
    hapticTap();

    try {
      const res = await api.post(`/games/${gameId}/chat/${messageId}/reactions`, {
        emoji,
      });
      mergeMessages([res.data?.message].filter(Boolean));
      setReactPickerFor(null);
    } catch (err) {
      setError(err.response?.data?.message || "Could not react.");
    } finally {
      setReactingId(null);
    }
  };

  const openReactionPicker = (messageId) => {
    if (!canPost || readOnly) {
      return;
    }

    hapticTap();
    setReactPickerFor(messageId);
  };

  if (!enabled) {
    return null;
  }

  return (
    <section className="bg-white rounded-2xl shadow mb-6 overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((value) => !value)}
        className="w-full flex items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-gray-100 text-left cursor-pointer"
      >
        <div className="flex items-center gap-2">
          <MessageCircle size={18} className="text-indigo-600" />
          <h2 className="font-bold text-gray-900">Game chat</h2>
          <span className="text-xs text-gray-500 hidden sm:inline">
            Players in this game only
          </span>
        </div>
        <span className="text-sm text-indigo-600">
          {expanded ? "Hide" : "Show"}
        </span>
      </button>

      {expanded && (
        <div className="px-4 sm:px-6 pb-4">
          {readOnly && (
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2 mt-4">
              {gameStatus === "completed"
                ? "This game has ended — chat is read-only."
                : gameStatus === "cancelled"
                  ? "This game was cancelled — chat is read-only."
                  : "Chat is closed for this game."}
            </p>
          )}

          <div
            ref={listRef}
            onScroll={handleListScroll}
            className="mt-4 h-56 sm:h-64 overflow-y-auto rounded-xl border border-gray-100 dark:border-slate-600 bg-gray-50 dark:bg-slate-900/70 px-3 py-3 space-y-1"
          >
            {loading ? (
              <p className="text-sm text-gray-500 text-center py-8">Loading messages…</p>
            ) : messages.length === 0 ? (
              <p className="text-sm text-gray-500 text-center py-8">
                {readOnly
                  ? "No messages were sent in this game."
                  : "Say hi while you wait for the spin…"}
              </p>
            ) : (
              buildChatTimelineItems(messages).map((item) => {
                if (item.type === "date") {
                  const label = formatChatDaySeparator(item.iso, new Date(dateTick));

                  return (
                    <div
                      key={item.key}
                      className="flex justify-center py-2"
                      role="separator"
                      aria-label={label}
                    >
                      <span className="rounded-lg bg-gray-200/95 dark:bg-slate-700/95 px-3 py-1 text-[11px] font-medium text-gray-600 dark:text-slate-300 shadow-sm">
                        {label}
                      </span>
                    </div>
                  );
                }

                const message = item.message;
                const isMine =
                  currentUserId &&
                  Number(message.user?.id) === Number(currentUserId);
                const reactionRows = sortedReactionRows(message.reactions);
                const pressHandlers = longPressHandlers(() => openReactionPicker(message.id));

                return (
                  <div
                    key={item.key}
                    className={`flex items-end gap-2 py-1 ${
                      isMine ? "justify-end" : "justify-start"
                    }`}
                  >
                    {!isMine && <ChatAvatar user={message.user} size={32} />}

                    <div
                      data-chat-message={message.id}
                      className={`relative max-w-[78%] shrink-0 overflow-visible flex flex-col gap-0 ${
                        isMine ? "items-end" : "items-start"
                      }`}
                    >
                      {reactPickerFor === message.id && canPost && !readOnly && (
                        <ReactionPicker
                          emojis={allowedReactions}
                          messageId={message.id}
                          reactingId={reactingId}
                          onPick={toggleReaction}
                          align={isMine ? "right" : "left"}
                        />
                      )}

                      <div
                        className={`rounded-2xl px-3 py-2 text-sm select-none touch-manipulation w-fit max-w-full ${
                          isMine
                            ? "bg-indigo-600 text-white rounded-br-md"
                            : "bg-white dark:bg-[#262d31] border border-gray-200 dark:border-slate-600 text-gray-800 dark:text-slate-100 rounded-bl-md"
                        }`}
                        {...pressHandlers}
                      >
                        {!isMine && (
                          <p className="text-[11px] font-semibold mb-1 opacity-80">
                            {displayName(message.user)}
                          </p>
                        )}
                        <p className="whitespace-pre-wrap break-words">{message.body}</p>
                        {message.created_at && (
                          <time
                            dateTime={message.created_at}
                            className={`mt-1.5 block text-right text-[10px] leading-none ${
                              isMine
                                ? "text-indigo-100/85"
                                : "text-gray-400 dark:text-slate-400"
                            }`}
                          >
                            {formatChatMessageTime(message.created_at)}
                          </time>
                        )}
                      </div>

                      {reactionRows.length > 0 && (
                        <div
                          className={`flex max-w-[min(100%,14rem)] flex-wrap items-center gap-0.5 rounded-full border px-1.5 py-0.5 text-xs shadow-md ${
                            isMine ? "-mt-px mr-1" : "-mt-px ml-1"
                          } ${
                            message.my_reaction
                              ? "border-indigo-300/70 bg-white dark:bg-[#1a2332]"
                              : "border-gray-200 dark:border-slate-600 bg-white dark:bg-[#1a2332]"
                          }`}
                          role="group"
                          aria-label="Message reactions"
                        >
                          {reactionRows.map((row) => {
                            const count = Number(row.total || 0);
                            const isMineReaction = message.my_reaction === row.emoji;

                            return (
                              <button
                                key={`${message.id}-${row.emoji}`}
                                type="button"
                                disabled={!canPost || readOnly || reactingId === message.id}
                                title={
                                  isMineReaction
                                    ? "Remove your reaction"
                                    : `React with ${row.emoji}${count > 1 ? ` · ${count}` : ""}`
                                }
                                onClick={() => toggleReaction(message.id, row.emoji)}
                                className={`inline-flex items-center gap-0.5 rounded-full px-1 py-0.5 leading-none transition disabled:opacity-70 ${
                                  isMineReaction
                                    ? "bg-indigo-100 dark:bg-indigo-950/50 ring-1 ring-indigo-300/50"
                                    : "hover:bg-gray-100 dark:hover:bg-white/10"
                                }`}
                              >
                                <span className="text-[15px] leading-none">{row.emoji}</span>
                                {count > 1 && (
                                  <span className="text-[10px] font-medium text-gray-600 dark:text-slate-300 tabular-nums min-w-[0.65rem]">
                                    {count}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {canPost ? (
            <>
              <div className="mt-3 flex flex-wrap gap-2">
                {QUICK_PHRASES.map((phrase) => (
                  <button
                    key={phrase}
                    type="button"
                    onClick={() => sendPhrase(phrase)}
                    className="text-xs px-2.5 py-1 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700"
                  >
                    {phrase}
                  </button>
                ))}
              </div>
            <form onSubmit={sendMessage} className="mt-3 flex gap-2">
              <input
                type="text"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                maxLength={500}
                placeholder="Message players in this game…"
                className="flex-1 min-w-0 rounded-xl border border-gray-300 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="submit"
                disabled={sending || !draft.trim()}
                className="shrink-0 inline-flex items-center justify-center gap-1 rounded-xl bg-indigo-600 text-white px-4 py-2.5 text-sm font-medium disabled:opacity-50 cursor-pointer"
              >
                <Send size={16} />
                <span className="hidden sm:inline">Send</span>
              </button>
            </form>
            </>
          ) : (
            <p className="mt-3 text-xs text-gray-500 text-center">
              You can still read messages from this game.
            </p>
          )}

          {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
        </div>
      )}
    </section>
  );
}
