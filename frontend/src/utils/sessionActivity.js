const STORAGE_KEY = "spinluck_last_activity_at";

let lastActivityAt = readStored() ?? Date.now();

function readStored() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

function writeStored(at) {
  try {
    sessionStorage.setItem(STORAGE_KEY, String(at));
  } catch {
    // ignore
  }
}

export function touchSessionActivity() {
  lastActivityAt = Date.now();
  writeStored(lastActivityAt);
}

export function getLastActivityAt() {
  const stored = readStored();
  if (stored != null && stored > lastActivityAt) {
    lastActivityAt = stored;
  }
  return lastActivityAt;
}

export function resetSessionActivity() {
  touchSessionActivity();
}

export function clearSessionActivity() {
  lastActivityAt = Date.now();
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key === STORAGE_KEY && event.newValue) {
      const n = Number(event.newValue);
      if (Number.isFinite(n)) {
        lastActivityAt = n;
      }
    }
  });
}
