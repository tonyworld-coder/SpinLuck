import { formatNaira } from "./gameConstants";

/** Minimum Paystack available balance for Transfers (queued payouts + ops buffer). */
export function formatPaystackFloatRecommended(overview) {
  const value =
    overview?.paystack_float_recommended ?? overview?.paystack_recommended_minimum;

  if (value == null) {
    return null;
  }

  return formatNaira(Number(value) || 0);
}

export function paystackFloatBreakdown(overview) {
  if (!overview) {
    return null;
  }

  const floatTotal =
    overview.paystack_float_recommended ?? overview.paystack_recommended_minimum;

  if (floatTotal == null) {
    return null;
  }

  const pending = Number(overview.withdrawals_pending_amount) || 0;
  const buffer = Number(overview.paystack_operational_buffer) || 0;
  const blocks = Number(overview.paystack_buffer_blocks) || 1;
  const perBlock = Number(overview.paystack_buffer_per_100_players) || 10_000;
  const players = Number(overview.users_total) || 0;
  const liability = Number(overview.player_wallets_balance_total) || 0;

  return {
    floatTotal: Number(floatTotal) || 0,
    pending,
    buffer,
    blocks,
    perBlock,
    players,
    liability,
    liquidityToCoverPlayers: Number(overview.total_liquidity_for_players) || liability,
  };
}

/** @deprecated use formatPaystackFloatRecommended */
export function formatPaystackMinimum(overview) {
  return formatPaystackFloatRecommended(overview);
}

/** @deprecated use paystackFloatBreakdown */
export function paystackMinimumBreakdown(overview) {
  const breakdown = paystackFloatBreakdown(overview);

  if (!breakdown) {
    return null;
  }

  return {
    wallets: breakdown.liability,
    pending: breakdown.pending,
    buffer: breakdown.buffer,
    blocks: breakdown.blocks,
    perBlock: breakdown.perBlock,
    players: breakdown.players,
    total: breakdown.floatTotal,
  };
}
