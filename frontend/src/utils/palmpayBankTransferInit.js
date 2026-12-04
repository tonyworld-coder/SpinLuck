import { palmpayTransferExpiresAt } from "../components/PalmpayTransferExpiry";

/**
 * Normalize POST /deposits/initialize (PalmPay bank transfer) for the transfer modal.
 */
export function parsePalmpayBankTransferInit(response) {
  const root = response?.data;

  if (!root || root.gateway !== "palmpay") {
    return null;
  }

  const data = root.data ?? {};
  const vaRaw = data.virtualAccount ?? data.virtual_account ?? null;

  if (!vaRaw || typeof vaRaw !== "object") {
    return null;
  }

  const accountNumber =
    vaRaw.accountNumber ??
    vaRaw.account_number ??
    vaRaw.payerVirtualAccNo ??
    vaRaw.payer_virtual_acc_no ??
    null;

  const reference = data.reference ?? root.reference ?? null;

  if (!reference || accountNumber == null || String(accountNumber).trim() === "") {
    return null;
  }

  return {
    reference: String(reference).trim(),
    checkoutUrl: data.checkoutUrl ?? data.checkout_url ?? null,
    virtualAccount: {
      bankName: vaRaw.bankName ?? vaRaw.bank_name ?? null,
      accountName: vaRaw.accountName ?? vaRaw.account_name ?? null,
      accountNumber: String(accountNumber).trim(),
      amount: vaRaw.amount,
      walletCredit: vaRaw.walletCredit ?? vaRaw.wallet_credit,
      fee: vaRaw.fee,
    },
    expiresAt: palmpayTransferExpiresAt(vaRaw),
  };
}
