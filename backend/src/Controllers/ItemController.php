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

final class ItemController
{
    private static function ctx(): array
    {
        $user    = Auth::user();
        $eventId = Money::int(Request::input('event_id', Request::query('event_id', 0)), 0);
        if ($eventId <= 0) {
            $eventId = Guards::activeEventId((int) $user['id']) ?? 0;
        }
        $event = Guards::event($eventId, (int) $user['id']);
        return [(int) $user['id'], (int) $event['id']];
    }

    /** GET /api/events/{id}/items */
    public static function index(array $p): void
    {
        $user = Auth::user();
        $id   = Guards::intParam($p);
        Guards::event($id, (int) $user['id']);
        Response::json(['ok' => true, 'items' => Calculator::summary($id)['items']]);
    }

    private static function validate(array $in, bool $partial): array
    {
        $rules = [
            'name'        => 'required|max:150',
            'vendor'      => 'max:150',
            'unit'        => 'max:30',
            'qty'         => 'required|money',
            'unit_price'  => 'required|money',
            'status'      => 'in:rencana,negosiasi,deal,lunas',
            'due_date'    => 'date',
            'notes'       => 'max:500',
            'is_required' => 'in:0,1',
        ];
        if ($partial) {
            // Untuk PATCH kosongi aturan required pada field yang tidak dikirim.
            foreach ($rules as $k => $v) {
                if (!array_key_exists($k, $in)) {
                    $rules[$k] = implode('|', array_filter(explode('|', $v), static fn ($r) => $r !== 'required'));
                }
            }
        }
        return Validator::make($in, $rules);
    }

    /** POST /api/items */
    public static function store(array $_ = []): void
    {
        [, $eventId] = self::ctx();
        $in = [
            'event_id'    => $eventId,
            'category_id' => Request::input('category_id'),
            'name'        => (string) Request::input('name', ''),
            'vendor'      => (string) Request::input('vendor', ''),
            'unit'        => (string) Request::input('unit', 'paket'),
            'qty'         => Request::input('qty', 1),
            'unit_price'  => Request::input('unit_price', 0),
            'is_required' => Money::int(Request::input('is_required', 1), 1) ? 1 : 0,
            'status'      => (string) Request::input('status', 'rencana'),
            'due_date'    => Request::input('due_date'),
            'notes'       => (string) Request::input('notes', ''),
        ];

        $errors = self::validate($in, false);
        if ($errors === [] && $in['category_id'] !== null && $in['category_id'] !== '') {
            Guards::owned('categories', Money::int($in['category_id']), $eventId);
        }
        if ($errors !== []) {
            Response::error('Periksa isian item anggaran.', 422, ['fields' => $errors]);
            return;
        }

        $id = Database::insert('items', [
            'event_id'    => $eventId,
            'category_id' => $in['category_id'] !== null && $in['category_id'] !== '' ? Money::int($in['category_id']) : null,
            'name'        => trim($in['name']),
            'vendor'      => $in['vendor'] !== '' ? trim($in['vendor']) : null,
            'unit'        => $in['unit'] !== '' ? trim($in['unit']) : 'paket',
            'qty'         => Money::parse($in['qty'], 1),
            'unit_price'  => Money::parse($in['unit_price']),
            'is_required' => $in['is_required'],
            'status'      => $in['status'],
            'due_date'    => Money::dateOrNull($in['due_date']),
            'notes'       => $in['notes'] !== '' ? trim($in['notes']) : null,
        ]);

        Response::json(['ok' => true, 'id' => $id, 'summary' => Calculator::summary($eventId)], 201);
    }

    /** PUT /api/items/{id} */
    public static function update(array $p): void
    {
        [, $eventId] = self::ctx();
        $item = Guards::owned('items', Guards::intParam($p), $eventId);

        $in = [
            'category_id' => Request::input('category_id', $item['category_id']),
            'name'        => (string) Request::input('name', $item['name']),
            'vendor'      => (string) Request::input('vendor', $item['vendor']),
            'unit'        => (string) Request::input('unit', $item['unit']),
            'qty'         => Request::input('qty', $item['qty']),
            'unit_price'  => Request::input('unit_price', $item['unit_price']),
            'is_required' => Money::int(Request::input('is_required', $item['is_required']), 1) ? 1 : 0,
            'status'      => (string) Request::input('status', $item['status']),
            'due_date'    => Request::input('due_date', $item['due_date']),
            'notes'       => (string) Request::input('notes', $item['notes']),
        ];

        $errors = self::validate($in, false);
        if ($errors === [] && $in['category_id'] !== null && $in['category_id'] !== '') {
            Guards::owned('categories', Money::int($in['category_id']), $eventId);
        }
        if ($errors !== []) {
            Response::error('Periksa isian item anggaran.', 422, ['fields' => $errors]);
            return;
        }

        Database::update('items', [
            'category_id' => $in['category_id'] !== null && $in['category_id'] !== '' ? Money::int($in['category_id']) : null,
            'name'        => trim($in['name']),
            'vendor'      => $in['vendor'] !== '' ? trim($in['vendor']) : null,
            'unit'        => $in['unit'] !== '' ? trim($in['unit']) : 'paket',
            'qty'         => Money::parse($in['qty'], 1),
            'unit_price'  => Money::parse($in['unit_price']),
            'is_required' => $in['is_required'],
            'status'      => $in['status'],
            'due_date'    => Money::dateOrNull($in['due_date']),
            'notes'       => $in['notes'] !== '' ? trim($in['notes']) : null,
        ], 'id = ?', [(int) $item['id']]);

        Response::json(['ok' => true, 'summary' => Calculator::summary($eventId)]);
    }

    /** DELETE /api/items/{id} */
    public static function destroy(array $p): void
    {
        [, $eventId] = self::ctx();
        $item = Guards::owned('items', Guards::intParam($p), $eventId);
        Database::run('DELETE FROM items WHERE id = ?', [(int) $item['id']]);
        Response::json(['ok' => true, 'summary' => Calculator::summary($eventId)]);
    }

    /** POST /api/items/{id}/clone */
    public static function clone(array $p): void
    {
        [, $eventId] = self::ctx();
        $item = Guards::owned('items', Guards::intParam($p), $eventId);
        $new  = Database::insert('items', [
            'event_id'    => $eventId,
            'category_id' => $item['category_id'] !== null ? (int) $item['category_id'] : null,
            'name'        => mb_substr($item['name'] . ' (copy)', 0, 150),
            'vendor'      => $item['vendor'],
            'unit'        => $item['unit'],
            'qty'         => $item['qty'],
            'unit_price'  => $item['unit_price'],
            'is_required' => (int) $item['is_required'],
            'status'      => 'rencana',
            'due_date'    => $item['due_date'],
            'notes'       => $item['notes'],
        ]);
        Response::json(['ok' => true, 'id' => $new, 'summary' => Calculator::summary($eventId)], 201);
    }

    /**
     * POST /api/items/{id}/auto-pay — buat pembayaran otomatis:
     * DP persentase tertentu (default 30%) atau pelunasan sesuai sisa.
     */
    public static function autoPay(array $p): void
    {
        [, $eventId] = self::ctx();
        $item = Guards::owned('items', Guards::intParam($p), $eventId);

        $mode   = (string) Request::input('mode', 'dp');
        $percent = Money::parse(Request::input('percent', 30), 30);
        $total  = Calculator::itemTotal($item);
        if ($total <= 0) {
            Response::error('Nilai item masih nol, tidak bisa dibuatkan pembayaran.', 422);
            return;
        }
        $paid   = (float) Database::scalar('SELECT COALESCE(SUM(amount),0) FROM payments WHERE item_id = ?', [(int) $item['id']]);
        $target = $mode === 'lunas' ? $total : round($total * min(100, max(0, $percent)) / 100, 2);
        $amount = round($target - $paid, 2);

        if ($amount <= 0) {
            Response::error('Pembayaran sudah mencapai target, tidak ada sisa yang perlu dibayar.', 422);
            return;
        }

        $id = Database::insert('payments', [
            'event_id' => $eventId,
            'item_id'  => (int) $item['id'],
            'label'    => $mode === 'lunas' ? 'Pelunasan ' . $item['name'] : 'DP ' . rtrim(rtrim(number_format($percent, 1, '.', ''), '0'), '.') . '% ' . $item['name'],
            'amount'   => $amount,
            'paid_at'  => Money::dateOrNull(Request::input('paid_at')) ?: date('Y-m-d'),
            'method'   => (string) Request::input('method', 'transfer'),
            'payer'    => (string) Request::input('payer', ''),
            'note'     => 'Dibuat otomatis dari item anggaran',
        ]);

        if ($mode === 'lunas' || round($paid + $amount, 2) >= $total) {
            Database::update('items', ['status' => 'lunas'], 'id = ?', [(int) $item['id']]);
        } elseif ($mode === 'dp') {
            Database::update('items', ['status' => 'deal'], 'id = ? AND status = ?', [(int) $item['id'], 'rencana']);
        }

        Response::json(['ok' => true, 'payment_id' => $id, 'amount' => $amount, 'summary' => Calculator::summary($eventId)], 201);
    }
}
