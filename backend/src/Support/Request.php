<?php

declare(strict_types=1);

namespace BudgetNikah\Support;

final class Request
{
    /** @var array<string,mixed>|null */
    private static ?array $body = null;

    public static function method(): string
    {
        return strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
    }

    /** Path relatif terhadap entry point, mis. "/api/items/12". */
    public static function path(): string
    {
        $raw = $_SERVER['PATH_INFO'] ?? '';
        if ($raw === '') {
            $uri        = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
            $scriptName = str_replace('\\', '/', $_SERVER['SCRIPT_NAME'] ?? '/index.php');
            $base       = rtrim(dirname($scriptName), '/');
            // PHP built-in server + skrip router: SCRIPT_NAME bisa merujuk ke berkas
            // yang diminta (mis. /src/bootstrap.php), bukan ke index.php. Kalau begitu,
            // jangan jadikan ia basis — pakai URI utuh.
            if (PHP_SAPI === 'cli-server' && !str_ends_with($scriptName, '/index.php')) {
                $base = '';
            }
            $raw = ($base !== '' && $base !== '/' && str_starts_with($uri, $base))
                ? substr($uri, strlen($base))
                : $uri;
        }
        $raw = '/' . trim((string) $raw, '/');
        return $raw === '/' ? '/' : rtrim($raw, '/');
    }

    /** @return array<string,mixed> */
    public static function body(): array
    {
        if (self::$body !== null) {
            return self::$body;
        }
        $data = [];
        $raw  = file_get_contents('php://input') ?: '';
        $ct   = strtolower($_SERVER['CONTENT_TYPE'] ?? '');

        if ($raw !== '') {
            if (str_contains($ct, 'application/json')) {
                $decoded = json_decode($raw, true);
                $data    = is_array($decoded) ? $decoded : [];
            } elseif (str_contains($ct, 'application/x-www-form-urlencoded') || str_contains($ct, 'multipart/form-data')) {
                $data = $_POST;
            }
        }
        if ($data === [] && $_POST !== []) {
            $data = $_POST;
        }
        return self::$body = $data;
    }

    public static function input(string $key, mixed $default = null): mixed
    {
        $body = self::body();
        if (array_key_exists($key, $body)) {
            return $body[$key];
        }
        return $_GET[$key] ?? $default;
    }

    public static function query(string $key, mixed $default = null): mixed
    {
        return $_GET[$key] ?? $default;
    }

    public static function header(string $name): ?string
    {
        $key = 'HTTP_' . strtoupper(str_replace('-', '_', $name));
        return isset($_SERVER[$key]) ? (string) $_SERVER[$key] : null;
    }

    public static function isWrite(): bool
    {
        return in_array(self::method(), ['POST', 'PUT', 'PATCH', 'DELETE'], true);
    }

    public static function ip(): string
    {
        foreach (['HTTP_X_FORWARDED_FOR', 'HTTP_CF_CONNECTING_IP', 'REMOTE_ADDR'] as $k) {
            if (!empty($_SERVER[$k])) {
                $val = explode(',', (string) $_SERVER[$k])[0];
                return trim($val);
            }
        }
        return '0.0.0.0';
    }
}
