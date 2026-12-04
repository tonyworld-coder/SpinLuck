const CACHE_KEY = "spinluck-payment-config-v1";
const CACHE_TTL_MS = 10 * 60 * 1000;

export function readPaymentConfigCache() {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw);
    if (!parsed?.data || Date.now() - Number(parsed.at || 0) > CACHE_TTL_MS) {
      sessionStorage.removeItem(CACHE_KEY);
      return null;
    }

    return parsed.data;
  } catch {
    return null;
  }
}

export function writePaymentConfigCache(data) {
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), data }));
  } catch {
    // ignore quota / private mode
  }
}
