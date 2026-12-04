function startOfLocalDay(date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);

  return copy;
}

export function localDayKey(isoString) {
  if (!isoString) {
    return null;
  }

  const date = new Date(isoString);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");

  return `${y}-${m}-${d}`;
}

/**
 * WhatsApp-style day label (relative to viewer's "now" when rendered).
 */
export function formatChatDaySeparator(isoString, now = new Date()) {
  if (!isoString) {
    return "";
  }

  const date = new Date(isoString);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  if (date.getFullYear() !== now.getFullYear()) {
    return date.toLocaleDateString(undefined, {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }

  const msgDay = startOfLocalDay(date);
  const today = startOfLocalDay(now);
  const diffDays = Math.round((today - msgDay) / (24 * 60 * 60 * 1000));

  if (diffDays <= 0) {
    return "Today";
  }

  if (diffDays === 1) {
    return "Yesterday";
  }

  if (diffDays <= 6) {
    return date.toLocaleDateString(undefined, { weekday: "long" });
  }

  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/** Time only on each bubble (WhatsApp-style). */
export function formatChatMessageTime(isoString) {
  if (!isoString) {
    return "";
  }

  const date = new Date(isoString);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function buildChatTimelineItems(messages) {
  if (!Array.isArray(messages) || messages.length === 0) {
    return [];
  }

  const items = [];
  let lastDayKey = null;

  for (const message of messages) {
    const dayKey = localDayKey(message.created_at);

    if (dayKey && dayKey !== lastDayKey) {
      items.push({
        type: "date",
        key: `date-${dayKey}`,
        iso: message.created_at,
      });
      lastDayKey = dayKey;
    }

    items.push({
      type: "message",
      key: `msg-${message.id}`,
      message,
    });
  }

  return items;
}
