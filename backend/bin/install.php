<?php
/**
 * Installer CLI.
 *
 *   php bin/install.php                 # buat tabel sesuai config/schema.sql
 *   php bin/install.php --demo          # + akun demo lengkap (demo@budgetnikah.test / Demo1234)
 *   php bin/install.php --fresh --demo  # hapus tabel lama dulu (schema.sql sudah DROP)
 *   php bin/install.php --admin="Nama|email@x.com|KataSandi123"
 */

declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit('Installer hanya boleh dijalankan dari terminal (CLI).');
}

require dirname(__DIR__) . '/src/bootstrap.php';

use BudgetNikah\Support\Auth;
use BudgetNikah\Support\Config;
use BudgetNikah\Support\Database;
use BudgetNikah\Support\EventDefaults;
use BudgetNikah\Support\Money;

$argvv = $_SERVER['argv'];
$has   = static fn (string $needle): bool => (bool) array_filter($argvv, static fn ($a) => str_starts_with($a, $needle));
$arg   = static function (string $needle, ?string $default = null) use ($argvv): ?string {
    foreach ($argvv as $a) {
        if (str_starts_with($a, $needle)) {
            return substr($a, strlen($needle)) ?: $default;
        }
    }
    return $default;
};

$cfg = (array) Config::get('db');
line('Koneksi ke database', "{$cfg['user']}@" . ($cfg['socket'] ?: $cfg['host'] . ':' . $cfg['port']) . ' / ' . $cfg['name']);

// 1) pastikan database ada
$dsnBase = !empty($cfg['socket'])
    ? 'mysql:unix_socket=' . $cfg['socket'] . ';charset=utf8mb4'
    : sprintf('mysql:host=%s;port=%d;charset=utf8mb4', $cfg['host'], (int) $cfg['port']);

try {
    $root = new PDO($dsnBase, (string) $cfg['user'], (string) $cfg['pass'], [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    $root->exec(sprintf('CREATE DATABASE IF NOT EXISTS `%s` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci', str_replace('`', '', (string) $cfg['name'])));
    line('Database', 'siap');
} catch (PDOException $e) {
    fail('Tidak bisa terhubung ke MySQL: ' . $e->getMessage() . "\n  → cek config/config.local.php");
}

// 2) jalankan skema
$schema = file_get_contents(dirname(__DIR__) . '/config/schema.sql');
if ($schema === false) {
    fail('config/schema.sql tidak ditemukan.');
}
line('Skema', 'menjalankan ' . count(array_filter(explode(';', $schema))) . ' pernyataan SQL...');
Database::pdo()->exec($schema);
line('Skema', 'tabel users, events, categories, items, payments, funders, checklist dibuat');

// 3) akun admin manual
if ($admin = $arg('--admin=')) {
    $parts = explode('|', $admin);
    if (count($parts) < 3) {
        fail('Format --admin="Nama|email@x.com|KataSandi123"');
    }
    $res = Auth::register($parts[0], $parts[1], $parts[2]);
    if (!$res['ok']) {
        line('Akun', $res['error']);
    } else {
        line('Akun', $res['user']['email'] . ' dibuat (dengan acara + template anggaran)');
    }
}

// 4) data demo
if ($has('--demo')) {
    $email = 'demo@budgetnikah.test';
    $pass  = 'Demo1234';
    if ((int) Database::scalar('SELECT COUNT(*) FROM users WHERE email = ?', [$email]) > 0) {
        Database::run('DELETE FROM users WHERE email = ?', [$email]);
    }
    $userId = Database::insert('users', [
        'name'          => 'Rani & Dimas',
        'email'         => $email,
        'password_hash' => password_hash($pass, PASSWORD_DEFAULT),
    ]);

    $reception = date('Y-m-d', strtotime('+5 months'));
    $akad      = date('Y-m-d', strtotime($reception . ' -21 days'));
    $eventId   = EventDefaults::createForUser($userId, 'Rani', [
        'title'          => 'Resepsi Rani & Dimas',
        'bride'          => 'Rani Amelia',
        'groom'          => 'Dimas Prakoso',
        'akad_date'      => $akad,
        'reception_date' => $reception,
        'venue'          => 'Grand Ballroom Hotel Cendana',
        'city'           => 'Bandung',
        'guest_target'   => 400,
        'total_budget'   => 120000000,
    ]);

    // Some items sudahDeal / lunas + riwayat pembayaran, biar dashboard berisi.
    $plan = [
        'Sewa gedung resepsi'              => ['deal', 8000000, 'DP 45% gedung', 'transfer'],
        'Sewa tenda akad'                  => ['lunas', null, 'Lunas tenda akad', 'transfer'],
        'Paket prasmanan tamu'             => ['deal', 26000000, 'DP 10% katering', 'transfer'],
        'Paket MUA akad & resepsi'         => ['deal', 1500000, 'DP MUA', 'tunai'],
        'Sewa kebaya & beskap'             => ['negosiasi', 0, '', ''],
        'Dekor pelaminan'                  => ['deal', 2500000, 'DP dekorasi', 'transfer'],
        'Fotografer (2 orang)'             => ['lunas', null, 'Lunas fotografer', 'transfer'],
        'Videografer + cinematic'          => ['deal', 2000000, 'DP video', 'ewallet'],
        'Undangan digital'                 => ['lunas', null, 'Lunas undangan digital', 'kredit'],
        'Undangan fisik'                    => ['rencana', 0, '', ''],
        'MC akad & resepsi'                => ['deal', 500000, 'DP MC', 'tunai'],
        'Organ tunggal / musik akustik'    => ['rencana', 0, '', ''],
        'Mobil pengantin'                  => ['deal', 750000, 'DP mobil', 'transfer'],
        'Kue pengantin & dessert'          => ['deal', 1000000, 'DP kue', 'transfer'],
    ];
    $totalPaid = 0.0;
    foreach ($plan as $name => [$status, $amount, $label, $method]) {
        $item = Database::one('SELECT * FROM items WHERE event_id = ? AND name = ?', [$eventId, $name]);
        if (!$item) {
            continue;
        }
        Database::update('items', ['status' => $status], 'id = ?', [(int) $item['id']]);
        $total = Money::parse($item['qty']) * Money::parse($item['unit_price']);
        $amt   = $amount !== null ? (float) $amount : ($status === 'lunas' ? $total : 0.0);
        if ($amt > 0) {
            Database::insert('payments', [
                'event_id' => $eventId,
                'item_id'  => (int) $item['id'],
                'label'    => $label ?: ('Pembayaran ' . $name),
                'amount'   => $amt,
                'paid_at'  => date('Y-m-d', strtotime('-' . random_int(3, 70) . ' days')),
                'method'   => $method ?: 'transfer',
                'payer'    => ['Keluarga Calon Istri', 'Pengantin', 'Keluarga Calon Suami'][random_int(0, 2)],
                'note'     => null,
            ]);
            $totalPaid += $amt;
        }
    }

    // Setoran tiap penanggung biaya
    $funders = Database::all('SELECT * FROM funders WHERE event_id = ?', [$eventId]);
    $i       = 0;
    foreach ($funders as $f) {
        $share = round($totalPaid * [0.4, 0.35, 0.25][$i % 3], 2);
        Database::update('funders', ['paid_amount' => $share], 'id = ?', [(int) $f['id']]);
        $i++;
    }

    // Checklist sebagian selesai
    $tasks = Database::all('SELECT * FROM checklist WHERE event_id = ? ORDER BY due_date', [$eventId]);
    foreach ($tasks as $idx => $t) {
        if ($idx < 6) {
            Database::update('checklist', ['done' => 1, 'done_at' => date('Y-m-d H:i:s', strtotime('-' . (30 - $idx * 4) . ' days'))], 'id = ?', [(int) $t['id']]);
        }
    }

    line('Data demo', 'user ' . $email . ' / ' . $pass . ' — acara "' . 'Resepsi Rani & Dimas' . '" (400 tamu, pagu Rp 120 jt)');
}

echo "\n";
line('Selesai', 'Backend siap. Lanjut: cd frontend && npm install && npm run build');
exit(0);

// ---------- helpers ----------
function line(string $label, string $msg): void
{
    echo str_pad($label, 14) . ': ' . $msg . PHP_EOL;
}

function fail(string $msg): never
{
    fwrite(STDERR, "GAGAL: {$msg}\n");
    exit(1);
}
