<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ShopOrder;
use App\Models\ShopProduct;
use App\Services\ShopOrderPaymentService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class ShopController extends Controller
{
    public function index()
    {
        $products = ShopProduct::query()
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get(['id', 'slug', 'name', 'description', 'price', 'delivery_note']);

        return response()->json(['products' => $products]);
    }

    public function show(ShopProduct $shopProduct)
    {
        if (! $shopProduct->is_active) {
            abort(404);
        }

        return response()->json([
            'product' => $shopProduct->only([
                'id',
                'slug',
                'name',
                'description',
                'price',
                'delivery_note',
            ]),
        ]);
    }

    public function checkout(Request $request)
    {
        $validated = $request->validate([
            'product_slug' => 'required|string|exists:shop_products,slug',
            'quantity' => 'nullable|integer|min:1|max:10',
            'customer_name' => 'required|string|max:120',
            'customer_email' => 'required|email|max:190',
            'customer_phone' => 'nullable|string|max:32',
        ]);

        $product = ShopProduct::query()
            ->where('slug', $validated['product_slug'])
            ->where('is_active', true)
            ->firstOrFail();

        $quantity = (int) ($validated['quantity'] ?? 1);
        $amount = round((float) $product->price * $quantity, 2);

        if ($amount < 100) {
            return response()->json(['message' => 'Order amount is below minimum.'], 422);
        }

        $secret = config('paystack.secret_key');

        if (! $secret) {
            return response()->json(['message' => 'Paystack is not configured.'], 503);
        }

        $reference = 'SHOP_'.strtoupper(Str::random(12));

        $order = ShopOrder::create([
            'shop_product_id' => $product->id,
            'user_id' => null,
            'customer_name' => trim($validated['customer_name']),
            'customer_email' => strtolower(trim($validated['customer_email'])),
            'customer_phone' => isset($validated['customer_phone'])
                ? trim($validated['customer_phone'])
                : null,
            'quantity' => $quantity,
            'amount' => $amount,
            'reference' => $reference,
            'status' => 'pending',
        ]);

        $frontend = rtrim((string) config('app.frontend_url'), '/');
        $callback = $frontend.'/payment-success?type=shop&reference='.urlencode($reference);

        $response = Http::withToken($secret)->post(
            config('paystack.payment_url').'/transaction/initialize',
            [
                'email' => $order->customer_email,
                'amount' => (int) round($amount * 100),
                'reference' => $reference,
                'callback_url' => $callback,
                'metadata' => [
                    'order_type' => 'shop',
                    'product_slug' => $product->slug,
                    'product_name' => $product->name,
                ],
            ]
        );

        $body = $response->json();

        if (! $response->successful() || ! ($body['status'] ?? false)) {
            $order->update(['status' => 'failed']);

            return response()->json([
                'message' => $body['message'] ?? 'Could not start Paystack checkout.',
            ], 422);
        }

        return response()->json([
            'gateway' => 'paystack',
            'order' => [
                'reference' => $order->reference,
                'amount' => $order->amount,
                'product_name' => $product->name,
            ],
            'data' => $body['data'] ?? [],
        ]);
    }

    public function verify(Request $request, ShopOrderPaymentService $payments)
    {
        $validated = $request->validate([
            'reference' => 'required|string',
        ]);

        $order = ShopOrder::query()
            ->with('product:id,name,slug,delivery_note')
            ->where('reference', $validated['reference'])
            ->first();

        if (! $order) {
            return response()->json(['message' => 'Order not found.'], 404);
        }

        if ($order->status === 'paid') {
            return response()->json([
                'message' => 'Order already paid.',
                'order' => $this->serializeOrder($order),
            ]);
        }

        $secret = config('paystack.secret_key');

        if (! $secret) {
            return response()->json(['message' => 'Paystack is not configured.'], 503);
        }

        $response = Http::withToken($secret)->get(
            config('paystack.payment_url').'/transaction/verify/'.$order->reference
        );

        $body = $response->json();
        $data = $body['data'] ?? [];

        if (! ($body['status'] ?? false) || ($data['status'] ?? '') !== 'success') {
            return response()->json([
                'message' => $body['message'] ?? 'Payment not successful yet.',
            ], 422);
        }

        $paidKobo = (int) ($data['amount'] ?? 0);
        $expectedKobo = (int) round(((float) $order->amount) * 100);

        if ($paidKobo !== $expectedKobo) {
            return response()->json(['message' => 'Payment amount does not match order.'], 422);
        }

        $payments->markPaid($order, 'verify');

        $order->refresh()->load('product:id,name,slug,delivery_note');

        return response()->json([
            'message' => 'Payment confirmed. Thank you for your purchase.',
            'order' => $this->serializeOrder($order),
        ]);
    }

    private function serializeOrder(ShopOrder $order): array
    {
        return [
            'reference' => $order->reference,
            'status' => $order->status,
            'amount' => $order->amount,
            'customer_email' => $order->customer_email,
            'paid_at' => $order->paid_at,
            'product' => $order->product ? [
                'name' => $order->product->name,
                'slug' => $order->product->slug,
                'delivery_note' => $order->product->delivery_note,
            ] : null,
        ];
    }
}
