<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('game_players', 'game_entry_id')) {
            Schema::table('game_players', function (Blueprint $table) {
                $table->unsignedBigInteger('game_entry_id')->nullable()->after('user_id');
            });
        }

        $this->dropForeignKeysOnColumn('game_players', 'game_entry_id');

        Schema::table('game_entries', function (Blueprint $table) {
            $table->index('game_id', 'game_entries_game_id_nonunique_idx');
        });

        Schema::table('game_players', function (Blueprint $table) {
            $table->index('game_id', 'game_players_game_id_nonunique_idx');
        });

        Schema::table('game_entries', function (Blueprint $table) {
            $table->dropUnique(['game_id', 'user_id']);
        });

        Schema::table('game_players', function (Blueprint $table) {
            $table->dropUnique(['game_id', 'user_id']);
        });

        $players = DB::table('game_players')->select('id', 'game_id', 'user_id')->orderBy('id')->get();

        foreach ($players as $player) {
            $entryId = DB::table('game_entries')
                ->where('game_id', $player->game_id)
                ->where('user_id', $player->user_id)
                ->value('id');

            if ($entryId) {
                DB::table('game_players')
                    ->where('id', $player->id)
                    ->update(['game_entry_id' => $entryId]);
            }
        }

        Schema::table('game_players', function (Blueprint $table) {
            if (! $this->foreignKeyExists('game_players', 'game_players_game_entry_id_foreign')) {
                $table->foreign('game_entry_id')
                    ->references('id')
                    ->on('game_entries')
                    ->cascadeOnDelete();
            }

            if (! $this->indexExists('game_players', 'game_players_user_stage1_house_unique')) {
                $table->unique(
                    ['game_id', 'user_id', 'current_house_id'],
                    'game_players_user_stage1_house_unique'
                );
            }
        });
    }

    public function down(): void
    {
        Schema::table('game_players', function (Blueprint $table) {
            $table->dropUnique('game_players_user_stage1_house_unique');
            $this->dropForeignKeysOnColumn('game_players', 'game_entry_id');
            $table->dropColumn('game_entry_id');
            $table->dropIndex('game_players_game_id_nonunique_idx');
            $table->unique(['game_id', 'user_id']);
        });

        Schema::table('game_entries', function (Blueprint $table) {
            $table->dropIndex('game_entries_game_id_nonunique_idx');
            $table->unique(['game_id', 'user_id']);
        });
    }

    private function dropForeignKeysOnColumn(string $table, string $column): void
    {
        foreach ($this->foreignKeyNames($table, $column) as $name) {
            Schema::table($table, function (Blueprint $blueprint) use ($name) {
                $blueprint->dropForeign($name);
            });
        }
    }

    /**
     * @return list<string>
     */
    private function foreignKeyNames(string $table, string $column): array
    {
        return collect(DB::select(
            'SELECT CONSTRAINT_NAME as name FROM information_schema.KEY_COLUMN_USAGE
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?
               AND REFERENCED_TABLE_NAME IS NOT NULL',
            [$table, $column]
        ))->pluck('name')->all();
    }

    private function foreignKeyExists(string $table, string $name): bool
    {
        return collect(DB::select(
            'SELECT CONSTRAINT_NAME as name FROM information_schema.TABLE_CONSTRAINTS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND CONSTRAINT_NAME = ? AND CONSTRAINT_TYPE = ?',
            [$table, $name, 'FOREIGN KEY']
        ))->isNotEmpty();
    }

    private function indexExists(string $table, string $name): bool
    {
        return collect(DB::select(
            'SELECT INDEX_NAME as name FROM information_schema.STATISTICS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?',
            [$table, $name]
        ))->isNotEmpty();
    }
};
