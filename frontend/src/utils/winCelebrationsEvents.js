/** @typedef {{ preferGamePlayerId?: number, preferGameId?: number }} CelebrationsRefreshOptions */

const listeners = new Set();

/**
 * Subscribe to celebration queue refresh requests (e.g. after a live draw ends).
 * @param {(options: CelebrationsRefreshOptions) => void} listener
 */
export function subscribeCelebrationsRefresh(listener) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

/**
 * Ask WinCelebrationsHost to reload pending acknowledgements.
 * @param {CelebrationsRefreshOptions} [options]
 */
export function requestCelebrationsRefresh(options = {}) {
  listeners.forEach((listener) => {
    listener(options);
  });
}
