# Withdrawal operations (admin)

Manual payout flow used by SpinLuck before clicking **Approve**.

## Daily process

1. Open **Withdrawals** in the admin sidebar (or `/admin/withdrawals`).
2. Filter by **Pending**.
3. For each request:
   - Match bank name, account name, and 10-digit account number to the player.
   - Confirm the locked amount and that the player still looks legitimate.
   - Transfer that exact amount from your business bank account (or Paystack transfer, if you use it off-platform).
4. Only after the bank transfer succeeds, click **Approve**. This marks the withdrawal paid.
5. If details are wrong or suspicious, click **Reject** — the locked amount returns to the player wallet.

## Cadence

- Check pending withdrawals at least once per business day (more often once volume grows).
- Keep a simple log (date, player, amount, bank ref) for disputes.

## Notes

- Approving in the app does **not** move money by itself — it records that you already paid.
- Never approve before transferring funds.
- See also the on-screen checklist on the Withdrawals page and the player-facing [Refund Policy](/refunds) in the app.
