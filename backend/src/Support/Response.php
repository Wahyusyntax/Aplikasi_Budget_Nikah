<?php

declare(strict_types=1);

namespace BudgetNikah\Support;

final class Response
{
    private static bool $sent = false;

    public static function json(mixed $data, int $status = 200): void
    {
        if (!headers_sent()) {
            self::headers();
            http_response_code($status);
            header('Content-Type: application/json; charset=utf-8');
            header('X-Content-Type-Options: nosniff');
            echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRESERVE_ZERO_FRACTION);
        }
        self::$sent = true;
    }

    public static function error(string $message, int $status = 400, array $extra = []): void
    {
        self::json(array_merge(['ok' => false, 'error' => $message], $extra), $status);
    }

    public static function headers(): void
    {
        if (headers_sent()) {
            return;
        }
        $csp = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
             . "img-src 'self' data:; font-src 'self' data:; connect-src 'self'; "
             . "object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

        header('X-Frame-Options: DENY');
        header('X-Content-Type-Options: nosniff');
        header('Referrer-Policy: same-origin');
        header('Content-Security-Policy: ' . $csp);
        header('Permissions-Policy: geolocation=(), microphone=(), camera=()');
        header('Cache-Control: no-store');
        if (Config::get('app.debug') === false) {
            header_remove('X-Powered-By');
        }
    }

    public static function wasSent(): bool
    {
        return self::$sent;
    }
}
