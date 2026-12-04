/**
 * @param {string} text
 * @returns {Promise<boolean>}
 */
export async function copyToClipboard(text) {
  const value = String(text ?? "");

  if (!value) {
    return false;
  }

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // fall through
  }

  try {
    const el = document.createElement("textarea");
    el.value = value;
    el.setAttribute("readonly", "");
    el.style.position = "fixed";
    el.style.left = "-9999px";
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

/** Plain Naira amount for bank apps (e.g. 505.06). */
export function formatAmountForBankCopy(amount) {
  const n = Number(amount);
  if (!Number.isFinite(n)) {
    return "";
  }
  return n.toFixed(2);
}

/**
 * PalmPay often returns account names like "MERCHANT(Pay NGN 10101.02)" — add grouping for display.
 */
export function formatPalmPayAccountNameDisplay(name) {
  const s = String(name ?? "").trim();
  if (!s) {
    return s;
  }

  return s.replace(/(Pay\s+NGN\s+)(\d+(?:\.\d{1,2})?)/gi, (_, label, numStr) => {
    const n = Number(numStr);
    if (!Number.isFinite(n)) {
      return label + numStr;
    }
    const hasDecimals = numStr.includes(".");
    return (
      label +
      n.toLocaleString(undefined, {
        minimumFractionDigits: hasDecimals ? 2 : 0,
        maximumFractionDigits: hasDecimals ? 2 : 0,
      })
    );
  });
}
