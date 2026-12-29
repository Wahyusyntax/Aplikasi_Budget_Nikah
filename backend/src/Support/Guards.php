<?php

declare(strict_types=1);

namespace BudgetNikah\Support;

final class Guards
{
    /** Ambil event milik user yang sedang login, atau hentikan request. */
    public static function event(int $eventId, int $userId): array
    {
        $row = Database::one('SELECT * FROM events WHERE id = ? AND user_id = ?', [$eventId, $userId]);
        if (!$row) {
            Response::error('Acara tidak ditemukan atau bukan milik Anda.', 404);
            exit;
        }
        return $row;
    }

    /** Event aktif user (terbaru diubah) — dipakai frontend saat belum memilih acara. */
    public static function activeEventId(int $userId): ?int
    {
        $row = Database::one('SELECT id FROM events WHERE user_id = ? ORDER BY updated_at DESC, id DESC LIMIT 1', [$userId]);
        return $row ? (int) $row['id'] : null;
    }

    /** Pastikan item/kategori milik event & user. */
    public static function owned(string $table, int $id, int $eventId): array
    {
        $row = Database::one(sprintf('SELECT * FROM %s WHERE id = ?', Database::quoteIdent($table)), [$id]);
        if (!$row || (int) $row['event_id'] !== $eventId) {
            Response::error('Data tidak ditemukan pada acara ini.', 404);
            exit;
        }
        return $row;
    }

    public static function intParam(array $args, string $key = 'id'): int
    {
        return isset($args[$key]) ? (int) $args[$key] : 0;
    }
}
