export function hapticTap() {
  try {
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate(12);
    }
  } catch {
    // ignore
  }
}

export function hapticSuccess() {
  try {
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate([10, 40, 10]);
    }
  } catch {
    // ignore
  }
}
