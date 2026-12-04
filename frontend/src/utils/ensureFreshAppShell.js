const BUILD_ID_STORAGE_KEY = "spinluck-build-id";

/**
 * After deploy, clients may keep stale hashed chunks when the filename did not change.
 * Compare the full server build-id.txt (includes asset hashes written at build time).
 */
export async function ensureFreshAppShell() {
  if (!import.meta.env.PROD) {
    return;
  }

  try {
    const res = await fetch(`/build-id.txt?_=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) {
      return;
    }

    const serverFingerprint = (await res.text()).trim();
    if (!serverFingerprint) {
      return;
    }

    const localFingerprint = localStorage.getItem(BUILD_ID_STORAGE_KEY);

    if (localFingerprint && localFingerprint !== serverFingerprint) {
      localStorage.setItem(BUILD_ID_STORAGE_KEY, serverFingerprint);

      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((reg) => reg.unregister()));
      }

      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => caches.delete(key)));
      }

      window.location.reload();
      return;
    }

    if (!localFingerprint) {
      localStorage.setItem(BUILD_ID_STORAGE_KEY, serverFingerprint);
    }
  } catch {
    // offline or missing build-id — continue with current shell
  }
}
