<?php
/**
 * SALIN file ini menjadi config.local.php lalu isi kredensial hosting Anda.
 * config.local.php adalah satu-satunya file yang boleh berisi kata sandi DB.
 */

return [
    'app' => [
        'debug'    => false,          // false di produksi
        'timezone' => 'Asia/Jakarta',
    ],
    'db' => [
        // Hostinger/cPanel biasanya "localhost"; beberapa hosting pakai socket sendiri.
        'host'   => 'localhost',
        'port'   => 3306,
        'socket' => null,             // isi bila host mengabaikan port, mis. '/tmp/mysqld.sock'
        'name'   => 'u123456789_budget_nikah', // nama DB dari panel (sering berprefix user)
        'user'   => 'u123456789_admin',
        'pass'   => 'GANTI-DENGAN-KATA-SANDI-DB',
    ],
    'session' => [
        'secure'   => true,           // true bila situs sudah HTTPS (disarankan)
        'lifetime' => 43200,
    ],
];
