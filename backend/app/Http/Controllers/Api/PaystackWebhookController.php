<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Deposit;
use App\Models\ShopOrder;
use App\Models\Transaction;
use App\Models\Wallet;
use App\Models\Withdrawal;
use App\Services\PaystackService;
use App\Services\ShopOrderPaymentService;
use App\Services\WithdrawalSettlementService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class PaystackWebhookController extends Controller
{
    public function __construct(
        protected WithdrawalSettlementService $settlement,
        protected ShopOrderPaymentService $shopPayments,
    ) {}

    public function handle(Request $request)
    {
        $payload = $request->getContent();
        $signature = $request->header('x-paystack-signature');
        $secret = config('paystack.secret_key');

        $computedSignature = hash_hmac('sha512', $payload, (string) $secret);

        if (! $signature || ! hash_equals($computedSignature, $signature)) {
            return response()->json([
                'message' => 'Invalid signature',
            ], 401);
        }

        $event = json_decode($payload, true);
        $eventName = $event['event'] ?? null;

        Log::info('PAYSTACK WEBHOOK', ['event' => $eventName]);

        return match ($eventName) {
            'charge.success' => $this->handleChargeSuccess($event),
            'transfer.success' => $this->handleTransferSuccess($event),
            'transfer.failed', 'transfer.reversed' => $this->handleTransferFailed($event),
            default => response()->json(['message' => 'Ignored']),
        };
    }

    protected function handleChargeSuccess(array $event)
    {
        $reference = $event['data']['reference'] ?? null;

        if (! $reference) {
            return response()->json(['message' => 'Missing reference'], 422);
        }

        $deposit = Deposit::where('reference', $reference)->first();

        if (! $deposit) {
            $order = ShopOrder::where('reference', $reference)->first();

            if (! $order) {
                return response()->json(['message' => 'Payment reference not found'], 404);
            }

            $paystackData = $event['data'] ?? [];

            if (! PaystackService::chargeAmountMatchesNaira((float) $order->amount, $paystackData)) {
                Log::warning('Paystack amount mismatch on shop webhook', [
                    'reference' => $order->reference,
                    'expected_kobo' => (int) round((float) $order->amount * 100),
                    'paystack_kobo' => (int) ($paystackData['amount'] ?? 0),
                    'requested_kobo' => $paystackData['requested_amount'] ?? null,
                ]);

                return response()->json([
                    'message' => 'Payment amount does not match order.',
                ], 422);
            }

            $this->shopPayments->markPaid($order, 'webhook');

            return response()->json(['message' => 'Shop order webhook processed']);
        }

        $paystackData = $event['data'] ?? [];

        if (! PaystackService::chargeAmountMatchesNaira((float) $deposit->amount, $paystackData)) {
            Log::warning('Paystack amount mismatch on webhook', [
                'reference' => $deposit->reference,
                'expected_kobo' => (int) round((float) $deposit->amount * 100),
                'paystack_kobo' => (int) ($paystackData['amount'] ?? 0),
                'requested_kobo' => $paystackData['requested_amount'] ?? null,
            ]);

            return response()->json([
                'message' => 'Payment amount does not match deposit.',
            ], 422);
        }

        $this->creditDepositOnce($deposit, 'Wallet funding via Paystack webhook');

        return response()->json(['message' => 'Webhook processed']);
    }

    protected function handleTransferSuccess(array $event)
    {
        $withdrawal = $this->findWithdrawalFromTransferEvent($event);

        if (! $withdrawal) {
            return response()->json(['message' => 'Withdrawal not found'], 404);
        }

        $this->settlement->markPaid($withdrawal);

        return response()->json(['message' => 'Transfer recorded']);
    }

    protected function handleTransferFailed(array $event)
    {
        $withdrawal = $this->findWithdrawalFromTransferEvent($event);

        if (! $withdrawal) {
            return response()->json(['message' => 'Withdrawal not found'], 404);
        }

        $reason = $event['data']['gateway_response']
            ?? $event['data']['reason']
            ?? 'Transfer failed';

        $this->settlement->markFailed($withdrawal, $reason);

        return response()->json(['message' => 'Transfer failure recorded']);
    }

    protected function findWithdrawalFromTransferEvent(array $event): ?Withdrawal
    {
        $data = $event['data'] ?? [];
        $reference = $data['reference'] ?? null;
        $transferCode = $data['transfer_code'] ?? null;

        if ($reference && str_starts_with($reference, 'WDR_')) {
            $internalRef = substr($reference, 4);

            $found = Withdrawal::where('reference', $internalRef)->first();

            if ($found) {
                return $found;
            }
        }

        if ($transferCode) {
            return Withdrawal::where('paystack_transfer_code', $transferCode)->first();
        }

        return null;
    }

    private function creditDepositOnce(Deposit $deposit, string $description): bool
    {
        return DB::transaction(function () use ($deposit, $description) {
            $locked = Deposit::where('id', $deposit->id)->lockForUpdate()->first();

            if (! $locked || $locked->status === 'success') {
                return false;
            }

            $locked->update(['status' => 'success']);

            $wallet = Wallet::firstOrCreate(
                ['user_id' => $locked->user_id],
                ['balance' => 0, 'locked_balance' => 0]
            );

            $wallet = Wallet::where('id', $wallet->id)->lockForUpdate()->first();
            $wallet->increment('balance', $locked->amount);

            $exists = Transaction::where('reference', $locked->reference)
                ->where('type', 'deposit')
                ->exists();

            if (! $exists) {
                Transaction::create([
                    'user_id' => $locked->user_id,
                    'type' => 'deposit',
                    'amount' => $locked->amount,
                    'reference' => $locked->reference,
                    'status' => 'success',
                    'description' => $description,
                ]);
            }

            return true;
        });
    }
}
