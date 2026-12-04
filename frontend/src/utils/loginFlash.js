const STORAGE_KEY = "spinluck_login_flash";

/** Show once on the next login page load (survives redirect, cleared after read). */
export function setLoginFlashMessage(message) {
  if (!message || typeof sessionStorage === "undefined") {
    return;
  }

  try {
    sessionStorage.setItem(STORAGE_KEY, String(message));
  } catch {
    // ignore quota / private mode
  }
}

export function consumeLoginFlashMessage() {
  if (typeof sessionStorage === "undefined") {
    return null;
  }

  try {
    const message = sessionStorage.getItem(STORAGE_KEY);
    if (message) {
      sessionStorage.removeItem(STORAGE_KEY);
      return message;
    }
  } catch {
    return null;
  }

  return null;
}
