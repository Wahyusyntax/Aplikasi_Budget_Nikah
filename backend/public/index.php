<?php
/**
 * Entry point tunggal: API (route /api/*) + sajikan berkas frontend (SPA).
 * Aman untuk Apache (`.htaccess` rewrite), nginx (`try_files ... /index.php$uri`),
 * maupun PHP built-in server (`php -S 127.0.0.1:8080 index.php`).
 */

declare(strict_types=1);

/*
 * Bootstrap dicari pada dua susunan folder:
 *   1) backend/public/index.php  -> ../src/bootstrap.php   (proyek / VPS)
 *   2) public_html/index.php     -> ./src/bootstrap.php    (paket deploy, semua di public_html)
 */
$bootstrap = null;
foreach ([__DIR__ . '/../src/bootstrap.php', __DIR__ . '/src/bootstrap.php'] as $candidate) {
    if (is_file($candidate)) {
        $bootstrap = $candidate;
        break;
    }
}
if ($bootstrap === null) {
    http_response_code(500);
    header('Content-Type: text/plain; charset=utf-8');
    exit('bootstrap.php tidak ditemukan. Pastikan folder src/ berada di samping file ini atau di folder induknya.');
}
require $bootstrap;

use BudgetNikah\Controllers\AuthController;
use BudgetNikah\Controllers\CategoryController;
use BudgetNikah\Controllers\ChecklistController;
use BudgetNikah\Controllers\EventController;
use BudgetNikah\Controllers\FunderController;
use BudgetNikah\Controllers\ItemController;
use BudgetNikah\Controllers\PaymentController;
use BudgetNikah\Controllers\ReportController;
use BudgetNikah\Support\Auth;
use BudgetNikah\Support\Csrf;
use BudgetNikah\Support\Request;
use BudgetNikah\Support\Response;
use BudgetNikah\Support\Router;

bn_session_start();

$path = Request::path();
$uri  = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';

// PHP built-in server (dev): hanya aset hasil build yang boleh disajikan langsung.
// Semua hal lain — termasuk .php, .sql, dan folder kode — lewat router ini.
if (PHP_SAPI === 'cli-server') {
    $rel = ltrim(str_replace('\\', '/', (string) $uri), '/');
    if (str_starts_with($rel, 'assets/') || $rel === 'favicon.svg') {
        if (is_file(__DIR__ . '/' . $rel)) {
            return false;
        }
    }
}

// Lapis pengaman: URI yang menunjuk ke folder kode internal selalu 404, apa pun
// susunan foldernya (paket datar menaruh src/ config/ bin/ di document root).
// Pencocokan per segmen, jadi "api/src" atau "xconfig" tidak ikut kena.
$probe = rawurldecode(ltrim(str_replace('\\', '/', (string) $uri), '/'));
$first = strtolower(explode('/', $probe, 2)[0] ?? '');
if (in_array($first, ['src', 'config', 'bin', 'tests', 'database', 'node_modules'], true)
    || preg_match('#\.(sql|log|md|env|sh|ini|bak)$#i', $probe) === 1) {
    Response::headers();
    Response::error('Not found.', 404);
    return;
}

if (!str_starts_with($path, '/api')) {
    serve_spa($path);
    return;
}

$router = new Router();

// ---- publik
$router->open('GET', '/api/ping', [AuthController::class, 'ping']);
$router->open('GET', '/api/me', [AuthController::class, 'me']);
$router->open('POST', '/api/auth/login', [AuthController::class, 'login']);
$router->open('POST', '/api/auth/register', [AuthController::class, 'register']);
$router->open('GET', '/api/csrf', static function (): void {
    Response::json(['ok' => true, 'csrf' => Csrf::token(), 'authed' => Auth::check()]);
});

// ---- butuh login
$router->post('/api/auth/logout', [AuthController::class, 'logout']);
$router->put('/api/me', [AuthController::class, 'updateProfile']);

$router->get('/api/events', [EventController::class, 'index']);
$router->post('/api/events', [EventController::class, 'store']);
$router->get('/api/events/{id}', [EventController::class, 'show']);
$router->put('/api/events/{id}', [EventController::class, 'update']);
$router->delete('/api/events/{id}', [EventController::class, 'destroy']);
$router->post('/api/events/{id}/duplicate', [EventController::class, 'duplicate']);
$router->get('/api/events/{id}/summary', [EventController::class, 'summary']);
$router->get('/api/events/{id}/categories', [CategoryController::class, 'index']);
$router->get('/api/events/{id}/items', [ItemController::class, 'index']);
$router->get('/api/events/{id}/payments', [PaymentController::class, 'index']);
$router->post('/api/events/{id}/apply-template', [ReportController::class, 'applyTemplate']);
$router->get('/api/events/{id}/export', [ReportController::class, 'export']);

$router->post('/api/categories', [CategoryController::class, 'store']);
$router->put('/api/categories/{id}', [CategoryController::class, 'update']);
$router->delete('/api/categories/{id}', [CategoryController::class, 'destroy']);
$router->post('/api/categories/{id}/sync-pagu', [CategoryController::class, 'syncPlanned']);

$router->post('/api/items', [ItemController::class, 'store']);
$router->put('/api/items/{id}', [ItemController::class, 'update']);
$router->delete('/api/items/{id}', [ItemController::class, 'destroy']);
$router->post('/api/items/{id}/clone', [ItemController::class, 'clone']);
$router->post('/api/items/{id}/auto-pay', [ItemController::class, 'autoPay']);

$router->post('/api/payments', [PaymentController::class, 'store']);
$router->put('/api/payments/{id}', [PaymentController::class, 'update']);
$router->delete('/api/payments/{id}', [PaymentController::class, 'destroy']);

$router->post('/api/funders', [FunderController::class, 'store']);
$router->post('/api/funders/normalize', [FunderController::class, 'normalize']);
$router->put('/api/funders/{id}', [FunderController::class, 'update']);
$router->delete('/api/funders/{id}', [FunderController::class, 'destroy']);

$router->post('/api/checklist', [ChecklistController::class, 'store']);
$router->post('/api/checklist/from-template', [ChecklistController::class, 'fromTemplate']);
$router->put('/api/checklist/{id}', [ChecklistController::class, 'update']);
$router->post('/api/checklist/{id}/toggle', [ChecklistController::class, 'toggle']);
$router->delete('/api/checklist/{id}', [ChecklistController::class, 'destroy']);

$router->get('/api/templates', [ReportController::class, 'templates']);

Response::headers();
$router->dispatch();

/**
 * Sajikan hasil build React (index.html + assets). Fallback ke panduan singkat
 * bila frontend belum di-build ke folder ini.
 *
 * Daftar putih: hanya folder `assets/` dan beberapa berkas akar yang boleh keluar.
 * Berkas .php/.sql/.md/.log dan folder kode internal tidak pernah diserve langsung,
 * supaya paket datar (src/ & config/ di dalam document root) tetap aman walau
 * aturan .htaccess diabaikan server.
 */
function serve_spa(string $path): void
{
    $index = __DIR__ . '/index.html';
    if (!is_file($index)) {
        serve_placeholder();
        return;
    }

    $rel  = ltrim(str_replace('\\', '/', $path), '/');
    $root = realpath(__DIR__) ?: __DIR__;

    // Folder kode internal — tolak sebelum apa pun.
    if (preg_match('#^(src|config|bin|tests|database|node_modules)(/|$)#i', $rel) === 1) {
        Response::error('Not found.', 404);
        return;
    }

    $allowedExt = [
        'js' => 'text/javascript', 'mjs' => 'text/javascript', 'css' => 'text/css',
        'svg' => 'image/svg+xml', 'png' => 'image/png', 'jpg' => 'image/jpeg',
        'jpeg' => 'image/jpeg', 'webp' => 'image/webp', 'ico' => 'image/x-icon',
        'woff' => 'font/woff', 'woff2' => 'font/woff2', 'ttf' => 'font/ttf',
        'map' => 'application/json', 'webmanifest' => 'application/manifest+json',
    ];
    $allowedRootFiles = ['favicon.svg', 'robots.txt', 'site.webmanifest', 'apple-touch-icon.png'];

    $file = realpath($root . '/' . $rel);
    $ok   = $rel !== '' && $file !== false && is_file($file)
        && str_starts_with($file, $root . DIRECTORY_SEPARATOR)
        && (str_starts_with($rel, 'assets/') || in_array($rel, $allowedRootFiles, true));

    if ($ok) {
        $ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));
        if (isset($allowedExt[$ext])) {
            header('Content-Type: ' . $allowedExt[$ext]);
            header('Cache-Control: public, max-age=31536000, immutable');
            header('X-Content-Type-Options: nosniff');
            readfile($file);
            return;
        }
    }

    // Rute SPA: selalu index.html dengan 200.
    header('Content-Type: text/html; charset=utf-8');
    header('Cache-Control: no-cache');
    readfile($index);
}

/** Halaman panduan singkat saat frontend belum di-build. */
function serve_placeholder(): void
{
    http_response_code(200);
    header('Content-Type: text/html; charset=utf-8');
    echo '<!doctype html><meta charset="utf-8"><title>Budget Nikah — API aktif</title>'
       . '<style>body{font-family:system-ui;max-width:640px;margin:64px auto;padding:0 20px;line-height:1.6;color:#111}'
       . 'code{background:#f3f4f6;padding:2px 6px;border-radius:4px}</style>'
       . '<h1>Backend Budget Nikah aktif</h1>'
       . '<p>API sudah berjalan, tetapi file <code>index.html</code> hasil build belum ada di folder ini. '
       . 'Jalankan <code>./scripts/build-deploy.sh</code> dari akar proyek.</p>'
       . '<p>Cek kesehatan: <a href="api/ping">api/ping</a></p>';
}
