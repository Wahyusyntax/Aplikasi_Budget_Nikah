<?php

declare(strict_types=1);

namespace BudgetNikah\Support;

use PDO;
use PDOException;

final class Database
{
    private static ?PDO $pdo = null;

    public static function pdo(): PDO
    {
        if (self::$pdo instanceof PDO) {
            return self::$pdo;
        }

        $cfg  = (array) Config::get('db');
        $opts = [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
            PDO::ATTR_STRINGIFY_FETCHES  => false,
        ];

        try {
            if (!empty($cfg['socket'])) {
                $dsn = sprintf('mysql:unix_socket=%s;dbname=%s;charset=utf8mb4', $cfg['socket'], $cfg['name']);
            } else {
                $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $cfg['host'] ?? '127.0.0.1', (int) ($cfg['port'] ?? 3306), $cfg['name']);
            }
            self::$pdo = new PDO($dsn, (string) ($cfg['user'] ?? ''), (string) ($cfg['pass'] ?? ''), $opts);
        } catch (PDOException $e) {
            Response::json([
                'ok'    => false,
                'error' => Config::get('app.debug')
                    ? 'Koneksi database gagal: ' . $e->getMessage()
                    : 'Koneksi database gagal. Periksa config/config.local.php (file config.local.php wajib ada).',
            ], 503);
            exit;
        }

        return self::$pdo;
    }

    /** @return array<int,array<string,mixed>> */
    public static function all(string $sql, array $params = []): array
    {
        $st = self::pdo()->prepare($sql);
        $st->execute($params);
        return $st->fetchAll();
    }

    public static function one(string $sql, array $params = []): ?array
    {
        $st = self::pdo()->prepare($sql);
        $st->execute($params);
        $row = $st->fetch();
        return $row === false ? null : $row;
    }

    public static function scalar(string $sql, array $params = [], mixed $default = null): mixed
    {
        $st = self::pdo()->prepare($sql);
        $st->execute($params);
        $val = $st->fetchColumn();
        return $val === false ? $default : $val;
    }

    public static function run(string $sql, array $params = []): int
    {
        $st = self::pdo()->prepare($sql);
        $st->execute($params);
        return $st->rowCount();
    }

    public static function insert(string $table, array $data): int
    {
        $cols = array_keys($data);
        $sql  = sprintf(
            'INSERT INTO %s (%s) VALUES (%s)',
            self::quoteIdent($table),
            implode(', ', array_map([self::class, 'quoteIdent'], $cols)),
            implode(', ', array_map(static fn ($c) => ':' . $c, $cols))
        );
        $st = self::pdo()->prepare($sql);
        foreach ($data as $k => $v) {
            $st->bindValue(':' . $k, $v, is_int($v) ? PDO::PARAM_INT : PDO::PARAM_STR);
        }
        $st->execute();
        return (int) self::pdo()->lastInsertId();
    }

    public static function update(string $table, array $data, string $where, array $whereParams = []): int
    {
        $sets = implode(', ', array_map(static fn ($c) => self::quoteIdent($c) . ' = :s_' . $c, array_keys($data)));

        // MySQL tidak mencampur placeholder "?" dan named: ubah "?" pada WHERE jadi :wN.
        $i    = -1;
        $wPos = [];
        $whereNamed = preg_replace_callback('/\?/', static function () use (&$i, &$wPos): string {
            $i++;
            $wPos[] = $i;
            return ':w_' . $i;
        }, $where) ?? $where;

        $sql = sprintf('UPDATE %s SET %s WHERE %s', self::quoteIdent($table), $sets, $whereNamed);
        $st  = self::pdo()->prepare($sql);

        foreach ($data as $k => $v) {
            $st->bindValue(':s_' . $k, $v, is_int($v) ? PDO::PARAM_INT : PDO::PARAM_STR);
        }
        $values = array_values($whereParams);
        foreach ($wPos as $idx) {
            $v = $values[$idx] ?? null;
            $st->bindValue(':w_' . $idx, $v, is_int($v) ? PDO::PARAM_INT : PDO::PARAM_STR);
        }
        $st->execute();
        return $st->rowCount();
    }

    /** Nama tabel/kolom tidak pernah berasal dari input user. */
    public static function quoteIdent(string $name): string
    {
        if (!preg_match('/^[A-Za-z0-9_]+$/', $name)) {
            throw new \InvalidArgumentException('Invalid identifier: ' . $name);
        }
        return '`' . $name . '`';
    }
}
