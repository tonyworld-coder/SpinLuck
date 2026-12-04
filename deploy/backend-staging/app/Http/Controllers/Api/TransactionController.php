<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;

class TransactionController extends Controller
{
    public function index(Request $request)
    {
        $perPage = min(max((int) $request->query('per_page', 20), 1), 50);
        $category = $request->query('category');
        $type = $request->query('type');
        $pendingOnly = filter_var($request->query('pending_only'), FILTER_VALIDATE_BOOLEAN);

        $query = $request->user()->transactions()->latest();

        if (is_string($type) && $type !== '') {
            $query->where('type', $type);
        } elseif (in_array($category, ['money_in', 'money_out', 'gaming'], true)) {
            $query->whereIn('type', match ($category) {
                'money_in' => ['deposit', 'winning', 'runner_up', 'bonus', 'refund'],
                'money_out' => ['withdrawal', 'game_entry'],
                'gaming' => ['game_entry', 'winning', 'runner_up', 'refund'],
                default => [],
            });
        }

        if ($pendingOnly) {
            $query->where('status', 'pending');
        }

        return response()->json($query->paginate($perPage));
    }
}
