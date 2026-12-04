/**
 * Redirect the player to PalmPay H5 checkout (checkoutUrl from POST /deposits/initialize).
 *
 * @param {string} checkoutUrl
 */
export function redirectToPalmPayCheckout(checkoutUrl) {
  if (!checkoutUrl || typeof checkoutUrl !== "string") {
    throw new Error("PalmPay checkout URL is missing.");
  }

  window.location.replace(checkoutUrl);
}
