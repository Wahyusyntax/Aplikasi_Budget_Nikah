<?php
/**
 * Bootstrap: autoload, konfigurasi, sesi aman, error handling JSON.
 */

declare(strict_types=1);

define('BN_ROOT', dirname(__DIR__));
define('BN_SRC', BN_ROOT . '/src');

spl_autoload_register(static function (string $class): void {
    if (strpos($class, 'BudgetNikah\\') !== 0) {
        return;
    }
    $rel  = str_replace('\\', '/', substr($class, strlen('BudgetNikah\\')));
    $file = BN_SRC . '/' . $rel . '.php';
    if (is_file($file)) {
        require_once $file;
    }
});

use BudgetNikah\Support\Config;
use BudgetNikah\Support\Response;

Config::load(require BN_ROOT . '/config/config.php');

date_default_timezone_set(Config::get('app.timezone', 'Asia/Jakarta'));

$debug = (bool) Config::get('app.debug', false);
ini_set('display_errors', $debug ? '1' : '0');
ini_set('log_errors', '1');
error_reporting(E_ALL);

set_exception_handler(static function (Throwable $e) use ($debug): void {
    error_log('[budget-nikah] ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    if (PHP_SAPI === 'cli') {
        fwrite(STDERR, 'GAGAL: ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine() . PHP_EOL);
        exit(1);
    }
    Response::json([
        'ok'    => false,
        'error' => $debug ? $e->getMessage() : 'Terjadi kesalahan pada server.',
        'file'  => $debug ? $e->getFile() . ':' . $e->getLine() : null,
    ], 500);
    exit;
});

set_error_handler(static function (int $no, string $str, string $file, int $line): bool {
    if (!(error_reporting() & $no)) {
        return false;
    }
    throw new ErrorException($str, 0, $no, $file, $line);
});

/**
 * Mulai session dengan cookie yang dikunci.
 */
function bn_session_start(): void
{
    if (session_active()) {
        return;
    }
    $secure = (bool) Config::get('session.secure', false)
        || (($_SERVER['HTTPS'] ?? '') === 'on')
        || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');

    session_name((string) Config::get('session.name', 'bnid'));
    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => bn_base_path(),
        'domain'   => '',
        'secure'   => $secure,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();

    // Rotasi berkala untuk membatasi umur session id.
    if (!isset($_SESSION['born'])) {
        $_SESSION['born'] = time();
    } elseif (time() - (int) $_SESSION['born'] > 86400) {
        session_regenerate_id(true);
        $_SESSION['born'] = time();
    }
}

/**
 * Path aplikasi relatif terhadap document root (mendukung install di subfolder).
 */
function bn_base_path(): string
{
    $script = str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/'));
    $script = rtrim($script, '/');
    return $script === '' ? '/' : $script . '/';
}

function session_active(): bool
{
    return session_status() === PHP_SESSION_ACTIVE;
}
