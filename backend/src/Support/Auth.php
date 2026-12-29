<?php

declare(strict_types=1);

namespace BudgetNikah\Support;

final class Auth
{
    public static function id(): ?int
    {
        return isset($_SESSION['uid']) ? (int) $_SESSION['uid'] : null;
    }

    public static function check(): bool
    {
        return self::id() !== null;
    }

    /** Guard: hentikan request dengan 401 bila belum login. */
    public static function user(): array
    {
        if (!self::check()) {
            Response::error('Sesi berakhir, silakan masuk kembali.', 401);
            exit;
        }
        $row = Database::one('SELECT id, name, email FROM users WHERE id = ?', [self::id()]);
        if (!$row) {
            self::logout();
            Response::error('Akun tidak ditemukan.', 401);
            exit;
        }
        return $row;
    }

    public static function attempt(string $email, string $password): array
    {
        $row = Database::one('SELECT * FROM users WHERE email = ?', [mb_strtolower(trim($email))]);
        $max = (int) Config::get('security.max_login_attempts', 8);
        $lock = (int) Config::get('security.lockout_minutes', 15);

        if ($row && $row['locked_until'] !== null && strtotime((string) $row['locked_until']) > time()) {
            $left = max(1, (int) ceil((strtotime((string) $row['locked_until']) - time()) / 60));
            return ['ok' => false, 'error' => "Terlalu banyak percobaan. Coba lagi dalam {$left} menit."];
        }

        $hash = $row ? (string) $row['password_hash'] : '$2y$10$usesomesillystringforsalttopadthechecktim1234567890abcdefghij';
        $ok   = password_verify($password, $hash);

        if (!$row || !$ok) {
            if ($row) {
                $fails = (int) $row['failed_attempts'] + 1;
                Database::update(
                    'users',
                    [
                        'failed_attempts' => $fails,
                        'locked_until'    => $fails >= $max
                            ? date('Y-m-d H:i:s', time() + $lock * 60)
                            : null,
                    ],
                    'id = ?',
                    [$row['id']]
                );
            }
            // Waktu respons dibuat hampir sama untuk mengurangi user enumeration.
            usleep(120000);
            return ['ok' => false, 'error' => 'Email atau kata sandi salah.'];
        }

        if (password_needs_rehash($hash, PASSWORD_DEFAULT)) {
            Database::update('users', ['password_hash' => password_hash($password, PASSWORD_DEFAULT)], 'id = ?', [$row['id']]);
        }

        session_regenerate_id(true);
        $_SESSION['uid']         = (int) $row['id'];
        $_SESSION['name']        = (string) $row['name'];
        $_SESSION['email']       = (string) $row['email'];
        $_SESSION['born']        = time();
        $_SESSION['csrf']        = Csrf::token(true);
        Database::run('UPDATE users SET failed_attempts = 0, locked_until = NULL, last_login_at = NOW() WHERE id = ?', [$row['id']]);

        return ['ok' => true, 'user' => ['id' => (int) $row['id'], 'name' => $row['name'], 'email' => $row['email']]];
    }

    public static function register(string $name, string $email, string $password, array $meta = []): array
    {
        $email = mb_strtolower(trim($email));
        if (Database::scalar('SELECT COUNT(*) FROM users WHERE email = ?', [$email]) > 0) {
            return ['ok' => false, 'error' => 'Email sudah terdaftar.'];
        }
        $id = Database::insert('users', [
            'name'          => trim($name),
            'email'         => $email,
            'password_hash' => password_hash($password, PASSWORD_DEFAULT),
        ]);
        $event = EventDefaults::createForUser($id, trim($name), $meta);

        session_regenerate_id(true);
        $_SESSION['uid']  = $id;
        $_SESSION['name'] = trim($name);
        $_SESSION['email'] = $email;
        $_SESSION['born']  = time();
        $_SESSION['csrf']  = Csrf::token(true);

        return ['ok' => true, 'user' => ['id' => $id, 'name' => trim($name), 'email' => $email], 'event_id' => $event];
    }

    public static function logout(): void
    {
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $p = session_get_cookie_params();
            setcookie(session_name(), '', time() - 42000, $p['path'], $p['domain'], $p['secure'], $p['httponly']);
        }
        if (session_active()) {
            session_destroy();
        }
    }
}
