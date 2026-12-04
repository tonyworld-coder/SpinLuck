function ceilMoney(amount) {
  return Math.ceil(amount * 100) / 100;
}

function palmpayPayInFee(net, methodConfig) {
  if (!methodConfig || typeof methodConfig !== "object") {
    return 0;
  }

  const percent = Math.max(0, Number(methodConfig.percent) || 0);
  const flat = Math.max(0, Number(methodConfig.flat) || 0);

  if (percent > 0 && percent < 100) {
    const gross = ceilMoney(net / (1 - percent / 100));
    return Math.max(0, gross - net) + flat;
  }

  return flat;
}

/** @param {number|string} netAmount */
export function depositQuoteFromConfig(paymentConfig, gateway, palmpayMethod, netAmount) {
  const net = Math.round(Number(netAmount) * 100) / 100;

  if (!net || net <= 0) {
    return null;
  }

  if (gateway !== "palmpay") {
    return { net, fee: 0, gross: net };
  }

  const payin = paymentConfig?.fees?.palmpay?.payin ?? {};
  const methodConfig =
    palmpayMethod === "pay_wallet" ? payin.pay_wallet : payin.bank_transfer;

  const fee = Math.round(palmpayPayInFee(net, methodConfig) * 100) / 100;

  return {
    net,
    fee,
    gross: Math.round((net + fee) * 100) / 100,
  };
}

/** @param {{ net: number, fee: number, total_debit?: number, gross?: number } | null} quote */
export function withdrawalTotalDebit(quote) {
  if (!quote) {
    return 0;
  }

  return quote.total_debit ?? quote.gross ?? quote.net + (quote.fee ?? 0);
}

function fmt(n) {
  return `₦${Number(n).toLocaleString("en-NG", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export function formatDepositFeeHint(quote) {
  if (!quote?.fee) {
    return null;
  }

  return `Wallet credit ${fmt(quote.net)} + fee ${fmt(quote.fee)} = you pay ${fmt(quote.gross)}`;
}

export function formatWithdrawFeeLine(quote) {
  if (!quote) {
    return null;
  }

  if (!quote.fee) {
    return `Total from wallet: ${fmt(withdrawalTotalDebit(quote))}`;
  }

  return `You receive ${fmt(quote.net)} · Fee ${fmt(quote.fee)} · Total from wallet ${fmt(withdrawalTotalDebit(quote))}`;
}
