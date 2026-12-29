<?php
/**
 * Konfigurasi aplikasi. Nilai produksi dibaca dari config/config.local.php
 * (file ini tidak ikut versi git) atau dari environment variable.
 */

$local = [];
$localFile = __DIR__ . '/config.local.php';
if (is_file($localFile)) {
    $local = require $localFile;
}

$env = static function (string $key, $default = null) {
    $value = getenv($key);
    return ($value === false || $value === '') ? $default : $value;
};

return [
    'app' => [
        'name'     => $env('APP_NAME', 'Budget Nikah'),
        'debug'    => filter_var($env('APP_DEBUG', $local['app']['debug'] ?? false), FILTER_VALIDATE_BOOLEAN),
        'timezone' => $env('APP_TZ', $local['app']['timezone'] ?? 'Asia/Jakarta'),
    ],
    'db' => [
        'host'     => $env('DB_HOST', $local['db']['host'] ?? '127.0.0.1'),
        'port'     => (int) $env('DB_PORT', $local['db']['port'] ?? 3306),
        'socket'   => $env('DB_SOCKET', $local['db']['socket'] ?? null),
        'name'     => $env('DB_NAME', $local['db']['name'] ?? 'budget_nikah'),
        'user'     => $env('DB_USER', $local['db']['user'] ?? 'root'),
        'pass'     => $env('DB_PASS', $local['db']['pass'] ?? ''),
        'charset'  => 'utf8mb4',
    ],
    'session' => [
        'name'     => $env('SESSION_NAME', 'bnid'),
        'secure'   => filter_var($env('SESSION_SECURE', $local['session']['secure'] ?? false), FILTER_VALIDATE_BOOLEAN),
        'lifetime' => (int) $env('SESSION_LIFETIME', 60 * 60 * 12),
    ],
    'security' => [
        'max_login_attempts' => 8,
        'lockout_minutes'    => 15,
        'min_password_len'   => 8,
    ],
];
