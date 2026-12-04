<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Game;
use App\Models\GameChatMessage;
use App\Models\GameChatMessageReaction;
use App\Models\GamePlayer;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class GameChatController extends Controller
{
    private const ACTIVE_STATUSES = ['lobby_open', 'countdown', 'starting', 'running'];

    private const ALLOWED_EMOJI = ['🔥', '👏', '😂', '🎉', '💪', '🍀'];

    public function index(Request $request, Game $game)
    {
        $afterId = max((int) $request->query('after_id', 0), 0);
        $reactionSince = $request->query('reaction_since');

        $this->ensurePlayer($request, $game);

        $viewerId = $request->user()->id;
        $messages = $this->loadMessages($game, $afterId, $viewerId);
        $since = null;

        if (is_string($reactionSince) && $reactionSince !== '') {
            try {
                $since = Carbon::parse($reactionSince);
            } catch (\Throwable) {
                $since = null;
            }
        }

        $messages = $this->mergeReactionUpdates($messages, $game, $viewerId, $since);

        return response()->json([
            'messages' => $messages,
            'can_post' => $this->canPost($game),
            'chat_open' => true,
            'allowed_reactions' => self::ALLOWED_EMOJI,
            'server_time' => now()->toIso8601String(),
        ]);
    }

    public function store(Request $request, Game $game)
    {
        $user = $request->user();
        $this->ensurePlayer($request, $game);

        if (! $this->canPost($game)) {
            return response()->json([
                'message' => 'Chat is closed for this game.',
            ], 422);
        }

        $validated = $request->validate([
            'body' => 'required|string|max:500',
        ]);

        $body = trim(strip_tags($validated['body']));

        if ($body === '') {
            return response()->json([
                'message' => 'Message cannot be empty.',
            ], 422);
        }

        $message = GameChatMessage::create([
            'game_id' => $game->id,
            'user_id' => $user->id,
            'body' => $body,
        ]);

        $message->load('user:id,name,username,profile_image');

        return response()->json([
            'message' => $this->serializeMessage($message, [], null),
            'can_post' => $this->canPost($game),
        ], 201);
    }

    public function react(Request $request, Game $game, GameChatMessage $message)
    {
        $user = $request->user();
        $this->ensurePlayer($request, $game);

        if ((int) $message->game_id !== (int) $game->id) {
            abort(404);
        }

        $validated = $request->validate([
            'emoji' => 'required|string|max:16',
        ]);

        $emoji = $validated['emoji'];

        if (! in_array($emoji, self::ALLOWED_EMOJI, true)) {
            return response()->json(['message' => 'Emoji not allowed.'], 422);
        }

        $existing = GameChatMessageReaction::where('game_chat_message_id', $message->id)
            ->where('user_id', $user->id)
            ->first();

        if ($existing && $existing->emoji === $emoji) {
            $existing->delete();
        } else {
            GameChatMessageReaction::updateOrCreate(
                [
                    'game_chat_message_id' => $message->id,
                    'user_id' => $user->id,
                ],
                ['emoji' => $emoji],
            );
        }

        $message->touch();

        $message->load('user:id,name,username,profile_image');

        $fresh = $message->fresh(['user:id,name,username,profile_image']);
        $payload = $this->attachReactions(collect([$fresh]), $user->id)->first();

        return response()->json([
            'message' => $payload,
        ]);
    }

    private function loadMessages(Game $game, int $afterId, int $viewerUserId)
    {
        $query = GameChatMessage::query()
            ->where('game_id', $game->id)
            ->with('user:id,name,username,profile_image');

        if ($afterId > 0) {
            $collection = $query
                ->where('id', '>', $afterId)
                ->orderBy('id')
                ->limit(100)
                ->get();
        } else {
            $collection = $query
                ->orderByDesc('id')
                ->limit(50)
                ->get()
                ->sortBy('id')
                ->values();
        }

        return $this->attachReactions($collection, $viewerUserId);
    }

    private function mergeReactionUpdates($messages, Game $game, int $viewerUserId, ?Carbon $since)
    {
        if (! $since) {
            return $messages;
        }

        $idsFromReactions = GameChatMessageReaction::query()
            ->where('updated_at', '>=', $since)
            ->whereHas('message', fn ($q) => $q->where('game_id', $game->id))
            ->pluck('game_chat_message_id');

        $idsFromMessages = GameChatMessage::query()
            ->where('game_id', $game->id)
            ->where('updated_at', '>=', $since)
            ->pluck('id');

        $messageIds = $idsFromReactions->merge($idsFromMessages)->unique()->values();

        if ($messageIds->isEmpty()) {
            return $messages;
        }

        $patch = GameChatMessage::query()
            ->where('game_id', $game->id)
            ->whereIn('id', $messageIds)
            ->with('user:id,name,username,profile_image')
            ->orderBy('id')
            ->get();

        $patched = $this->attachReactions($patch, $viewerUserId)->keyBy('id');
        $merged = collect($messages)->keyBy('id');

        foreach ($patched as $id => $row) {
            $merged[$id] = $row;
        }

        return $merged->sortBy('id')->values();
    }

    private function attachReactions($messages, int $viewerUserId)
    {
        if ($messages->isEmpty()) {
            return $messages;
        }

        $ids = $messages->pluck('id');

        $summaries = GameChatMessageReaction::query()
            ->select('game_chat_message_id', 'emoji', DB::raw('COUNT(*) as total'))
            ->whereIn('game_chat_message_id', $ids)
            ->groupBy('game_chat_message_id', 'emoji')
            ->get()
            ->groupBy('game_chat_message_id');

        $mine = GameChatMessageReaction::query()
            ->whereIn('game_chat_message_id', $ids)
            ->where('user_id', $viewerUserId)
            ->get()
            ->keyBy(fn ($row) => $row->game_chat_message_id);

        return $messages->map(function (GameChatMessage $message) use ($summaries, $mine) {
            $group = $summaries->get($message->id);
            $reactionRows = [];

            if ($group) {
                foreach ($group as $row) {
                    $reactionRows[] = [
                        'emoji' => $row->emoji,
                        'total' => (int) $row->total,
                    ];
                }
            }

            return $this->serializeMessage(
                $message,
                $reactionRows,
                $mine->get($message->id)?->emoji,
            );
        })->values();
    }

    private function serializeMessage(GameChatMessage $message, array $reactions, ?string $myReaction): array
    {
        $data = $message->toArray();
        $data['reactions'] = $reactions;
        $data['my_reaction'] = $myReaction;

        return $data;
    }

    private function ensurePlayer(Request $request, Game $game): void
    {
        $isPlayer = GamePlayer::query()
            ->where('game_id', $game->id)
            ->where('user_id', $request->user()->id)
            ->exists();

        if (! $isPlayer) {
            abort(403, 'Only players in this game can use the chat.');
        }
    }

    private function canPost(Game $game): bool
    {
        return in_array($game->status, self::ACTIVE_STATUSES, true);
    }
}
