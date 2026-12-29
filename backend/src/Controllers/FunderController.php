<?php

declare(strict_types=1);

namespace BudgetNikah\Controllers;

use BudgetNikah\Support\Auth;
use BudgetNikah\Support\Calculator;
use BudgetNikah\Support\Database;
use BudgetNikah\Support\Guards;
use BudgetNikah\Support\Money;
use BudgetNikah\Support\Request;
use BudgetNikah\Support\Response;
use BudgetNikah\Support\Validator;

final class FunderController
{
    private const RELATIONS = [
        'pengantin_wanita', 'pengantin_pria', 'keluarga_wanita',
        'keluarga_pria', 'sponsor', 'pinjaman', 'hibah',
    ];

    private static function ctx(): array
    {
        $user    = Auth::user();
        $eventId = Money::int(Request::input('event_id', Request::query('event_id', 0)), 0);
        if ($eventId <= 0) {
            $eventId = Guards::activeEventId((int) $user['id']) ?? 0;
        }
        return [(int) $user['id'], (int) Guards::event($eventId, (int) $user['id'])['id']];
    }

    /** POST /api/funders */
    public static function store(array $_ = []): void
    {
        [, $eventId] = self::ctx();
        $in = self::payload([
            'name'          => (string) Request::input('name', ''),
            'relation'      => (string) Request::input('relation', 'pengantin_wanita'),
            'share_percent' => Request::input('share_percent', 0),
            'paid_amount'   => Request::input('paid_amount', 0),
            'note'          => (string) Request::input('note', ''),
        ]);

        $errors = Validator::make($in, [
            'name'          => 'required|max:100',
            'relation'      => 'in:' . implode(',', self::RELATIONS),
            'share_percent' => 'percent',
            'paid_amount'   => 'money',
            'note'          => 'max:255',
        ]);
        if ($errors !== []) {
            Response::error('Periksa isian penanggung biaya.', 422, ['fields' => $errors]);
            return;
        }

        $id = Database::insert('funders', $in + ['event_id' => $eventId]);
        Response::json(['ok' => true, 'id' => $id, 'summary' => Calculator::summary($eventId)], 201);
    }

    /** PUT /api/funders/{id} */
    public static function update(array $p): void
    {
        [, $eventId] = self::ctx();
        $f = Guards::owned('funders', Guards::intParam($p), $eventId);
        $in = self::payload([
            'name'          => (string) Request::input('name', $f['name']),
            'relation'      => (string) Request::input('relation', $f['relation']),
            'share_percent' => Request::input('share_percent', $f['share_percent']),
            'paid_amount'   => Request::input('paid_amount', $f['paid_amount']),
            'note'          => (string) Request::input('note', $f['note']),
        ], $f);

        $errors = Validator::make($in, [
            'name'          => 'required|max:100',
            'relation'      => 'in:' . implode(',', self::RELATIONS),
            'share_percent' => 'percent',
            'paid_amount'   => 'money',
            'note'          => 'max:255',
        ]);
        if ($errors !== []) {
            Response::error('Periksa isian penanggung biaya.', 422, ['fields' => $errors]);
            return;
        }

        Database::update('funders', $in, 'id = ?', [(int) $f['id']]);
        Response::json(['ok' => true, 'summary' => Calculator::summary($eventId)]);
    }

    /** DELETE /api/funders/{id} */
    public static function destroy(array $p): void
    {
        [, $eventId] = self::ctx();
        $f = Guards::owned('funders', Guards::intParam($p), $eventId);
        Database::run('DELETE FROM funders WHERE id = ?', [(int) $f['id']]);
        Response::json(['ok' => true, 'summary' => Calculator::summary($eventId)]);
    }

    /** POST /api/funders/normalize — bagi rata sampai total 100%. */
    public static function normalize(array $_ = []): void
    {
        [, $eventId] = self::ctx();
        $rows = Database::all('SELECT id FROM funders WHERE event_id = ? ORDER BY id', [$eventId]);
        $n    = count($rows);
        if ($n === 0) {
            Response::error('Belum ada penanggung biaya di acara ini.', 404);
            return;
        }
        $each = round(100 / $n, 2);
        foreach ($rows as $i => $r) {
            $pct = $i === $n - 1 ? round(100 - $each * ($n - 1), 2) : $each;
            Database::update('funders', ['share_percent' => $pct], 'id = ?', [(int) $r['id']]);
        }
        Response::json(['ok' => true, 'summary' => Calculator::summary($eventId)]);
    }

    private static function payload(array $in, array $base = []): array
    {
        return [
            'name'          => trim($in['name']),
            'relation'      => $in['relation'],
            'share_percent' => round(Money::parse($in['share_percent'], (float) ($base['share_percent'] ?? 0)), 2),
            'paid_amount'   => Money::parse($in['paid_amount'], 0),
            'note'          => $in['note'] !== '' ? trim($in['note']) : null,
        ];
    }
}
