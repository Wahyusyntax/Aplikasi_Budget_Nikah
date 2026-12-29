<?php

declare(strict_types=1);

namespace BudgetNikah\Support;

final class Csrf
{
    /** Token panjang yang tidak berubah selama session hidup. */
    public static function token(bool $forceNew = false): string
    {
        if ($forceNew || empty($_SESSION['csrf']) || !is_string($_SESSION['csrf'])) {
            $_SESSION['csrf'] = bin2hex(random_bytes(32));
        }
        return $_SESSION['csrf'];
    }

    /**
     * Validasi token untuk method yang mengubah data.
     * Token dikirim lewat header X-CSRF-Token (atau body _csrf).
     */
    public static function verify(): bool
    {
        if (!Request::isWrite()) {
            return true;
        }
        $sent = Request::header('X-CSRF-Token') ?? (Request::body()['_csrf'] ?? null);
        $have = $_SESSION['csrf'] ?? null;
        return is_string($sent) && is_string($have) && $sent !== '' && hash_equals($have, $sent);
    }

    public static function guard(): void
    {
        if (!self::verify()) {
            Response::error('Token CSRF tidak valid atau sesi kedaluwarsa. Muat ulang halaman lalu coba lagi.', 419);
            exit;
        }
    }
}
