const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function isRetryableError(err) {
  const status = err.response?.status;

  if (status === 404 || status === 401 || status === 403 || status === 422) {
    return false;
  }

  return (
    !status ||
    status >= 500 ||
    status === 429 ||
    err.code === "ECONNABORTED" ||
    err.code === "ERR_NETWORK"
  );
}

/**
 * Retry transient API failures with exponential backoff.
 * Throws immediately on 404 and other non-retryable errors.
 */
export async function getWithRetry(
  requestFn,
  { maxAttempts = 8, baseDelayMs = 400, maxDelayMs = 4000, signal } = {},
) {
  let lastError;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }

    try {
      return await requestFn(signal);
    } catch (err) {
      if (
        signal?.aborted ||
        err.name === "AbortError" ||
        err.name === "CanceledError"
      ) {
        throw err;
      }

      lastError = err;

      if (!isRetryableError(err) || attempt === maxAttempts) {
        throw err;
      }

      const delay = Math.min(baseDelayMs * 2 ** (attempt - 1), maxDelayMs);
      await sleep(delay);
    }
  }

  throw lastError;
}
