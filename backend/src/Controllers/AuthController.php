<?php

declare(strict_types=1);

namespace BudgetNikah\Controllers;

use BudgetNikah\Support\Auth;
use BudgetNikah\Support\Csrf;
use BudgetNikah\Support\Database;
use BudgetNikah\Support\Money;
use BudgetNikah\Support\Request;
use BudgetNikah\Support\Response;
use BudgetNikah\Support\Validator;

final class AuthController
{
    public static function login(array $_ = []): void
    {
        $email    = (string) Request::input('email', '');
        $password = (string) Request::input('password', '');

        $errors = Validator::make(['email' => $email, 'password' => $password], [
            'email'    => 'required|email|max:150',
            'password' => 'required|min:6',
        ]);
        if ($errors !== []) {
            Response::error('Periksa kembali isian Anda.', 422, ['fields' => $errors]);
            return;
        }

        $res = Auth::attempt($email, $password);
        if (!$res['ok']) {
            Response::error($res['error'], 401);
            return;
        }

        Response::json([
            'ok'   => true,
            'user' => $res['user'],
            'csrf' => Csrf::token(),
        ]);
    }

    public static function register(array $_ = []): void
    {
        $data = [
            'name'        => (string) Request::input('name', ''),
            'email'       => (string) Request::input('email', ''),
            'password'    => (string) Request::input('password', ''),
            'password2'   => (string) Request::input('password_confirmation', Request::input('password2', '')),
        ];

        $errors = Validator::make($data, [
            'name'      => 'required|min:3|max:80',
            'email'     => 'required|email|max:150',
            'password'  => 'required|password|max:72',
            'password2' => 'required|same:password',
        ]);
        if ($errors !== []) {
            Response::error('Periksa kembali isian Anda.', 422, ['fields' => $errors]);
            return;
        }

        // Opsional: langsung isi pagu / tamu / tanggal untuk acara pertama.
        $meta = [
            'total_budget'   => Request::input('total_budget', 0),
            'guest_target'   => Request::input('guest_target', 0),
            'reception_date' => Request::input('reception_date', null),
            'title'          => 'Resepsi ' . trim($data['name']),
        ];
        $metaErrors = Validator::make($meta, [
            'total_budget'   => 'money',
            'guest_target'   => 'money',
            'reception_date' => 'date',
        ]);
        if ($metaErrors !== []) {
            Response::error('Periksa isian pagu, tamu, atau tanggal acara.', 422, ['fields' => $metaErrors]);
            return;
        }

        $res = Auth::register($data['name'], $data['email'], $data['password'], $meta);
        if (!$res['ok']) {
            Response::error($res['error'], 409);
            return;
        }

        Response::json([
            'ok'       => true,
            'user'     => $res['user'],
            'csrf'     => Csrf::token(),
            'event_id' => $res['event_id'],
        ], 201);
    }

    public static function logout(array $_ = []): void
    {
        Auth::logout();
        Response::json(['ok' => true]);
    }

    /** GET /api/me — status login + token CSRF untuk request berikutnya. */
    public static function me(array $_ = []): void
    {
        if (!Auth::check()) {
            Response::json(['ok' => true, 'authed' => false, 'csrf' => null]);
            return;
        }
        $uid = Auth::id();
        Response::json([
            'ok'     => true,
            'authed' => true,
            'user'   => Database::one('SELECT id, name, email, created_at FROM users WHERE id = ?', [$uid]),
            'csrf'   => Csrf::token(),
        ]);
    }

    /** PUT /api/me — ubah nama / kata sandi. */
    public static function updateProfile(array $_ = []): void
    {
        $user = Auth::user();
        $name = trim((string) Request::input('name', $user['name']));
        $data = [];

        $errors = Validator::make(['name' => $name], ['name' => 'required|min:3|max:80']);
        if ($errors !== []) {
            Response::error('Periksa kembali isian Anda.', 422, ['fields' => $errors]);
            return;
        }
        $data['name'] = $name;

        $newPass = (string) Request::input('password', '');
        if ($newPass !== '') {
            $passErrors = Validator::make(['password' => $newPass, 'current' => (string) Request::input('current_password', '')], [
                'password' => 'required|password|max:72',
                'current'  => 'required',
            ]);
            if ($passErrors !== []) {
                Response::error('Periksa kembali isian Anda.', 422, ['fields' => $passErrors]);
                return;
            }
            $hash = (string) Database::scalar('SELECT password_hash FROM users WHERE id = ?', [$user['id']]);
            if (!password_verify((string) Request::input('current_password'), $hash)) {
                Response::error('Kata sandi saat ini salah.', 422, ['fields' => ['current_password' => 'Kata sandi saat ini salah.']]);
                return;
            }
            $data['password_hash'] = password_hash($newPass, PASSWORD_DEFAULT);
        }

        Database::update('users', $data, 'id = ?', [$user['id']]);
        $_SESSION['name'] = $name;
        Response::json(['ok' => true, 'user' => ['id' => (int) $user['id'], 'name' => $name, 'email' => $user['email']]]);
    }

    /** GET /api/ping — cek sehat server + koneksi database. */
    public static function ping(array $_ = []): void
    {
        $db = true;
        try {
            Database::scalar('SELECT 1');
        } catch (\Throwable $e) {
            $db = false;
        }
        Response::json(['ok' => true, 'php' => PHP_VERSION, 'db' => $db, 'time' => date('c')]);
    }
}
