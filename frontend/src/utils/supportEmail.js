/** Public support inbox (baked at build via VITE_SUPPORT_EMAIL). */
export function getSupportEmail() {
  return import.meta.env.VITE_SUPPORT_EMAIL || "support@spinluck.ng";
}

export function getSupportMailtoHref(subject = "SpinLuck support") {
  const email = getSupportEmail();
  const params = new URLSearchParams({ subject });
  return `mailto:${email}?${params.toString()}`;
}
