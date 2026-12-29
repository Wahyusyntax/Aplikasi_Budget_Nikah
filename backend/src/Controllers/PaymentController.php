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

final class PaymentController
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

    /** GET /api/events/{id}/payments */
    public static function index(array $p): void
    {
        $user = Auth::user();
        $id   = Guards::intParam($p);
        Guards::event($id, (int) $user['id']);
        $rows = Database::all(
            'SELECT py.*, it.name AS item_name
               FROM payments py
               LEFT JOIN items it ON it.id = py.item_id
              WHERE py.event_id = ?
              ORDER BY py.paid_at DESC, py.id DESC', [$id]
        );
        Response::json([
            'ok'       => true,
            'payments' => array_map(static fn ($r) => Money::hydrate($r, ['amount'], ['id', 'event_id', 'item_id']), $rows),
        ]);
    }

    /** POST /api/payments */
    public static function store(array $_ = []): void
    {
        [, $eventId] = self::ctx();
        $in = [
            'item_id' => Request::input('item_id'),
            'label'   => (string) Request::input('label', ''),
            'amount'  => Request::input('amount', 0),
            'paid_at' => Request::input('paid_at'),
            'method'  => (string) Request::input('method', 'transfer'),
            'payer'   => (string) Request::input('payer', ''),
            'note'    => (string) Request::input('note', ''),
        ];

        $errors = Validator::make($in, [
            'label'   => 'required|max:150',
            'amount'  => 'required|money',
            'paid_at' => 'required|date',
            'method'  => 'in:transfer,tunai,kartu_debit,ewallet,kredit',
            'payer'   => 'max:80',
            'note'    => 'max:255',
        ]);

        $itemId = null;
        if ($in['item_id'] !== null && $in['item_id'] !== '') {
            $item   = Guards::owned('items', Money::int($in['item_id']), $eventId);
            $itemId = (int) $item['id'];
        }
        if (Money::parse($in['amount']) <= 0) {
            $errors['amount'] = 'Nominal harus lebih besar dari nol.';
        }
        if ($errors !== []) {
            Response::error('Periksa isian pembayaran.', 422, ['fields' => $errors]);
            return;
        }

        $id = Database::insert('payments', [
            'event_id' => $eventId,
            'item_id'  => $itemId,
            'label'    => trim($in['label']),
            'amount'   => Money::parse($in['amount']),
            'paid_at'  => Money::dateOrNull($in['paid_at']),
            'method'   => $in['method'],
            'payer'    => $in['payer'] !== '' ? trim($in['payer']) : null,
            'note'     => $in['note'] !== '' ? trim($in['note']) : null,
        ]);

        self::syncItemStatus($itemId);
        Response::json(['ok' => true, 'id' => $id, 'summary' => Calculator::summary($eventId)], 201);
    }

    /** PUT /api/payments/{id} */
    public static function update(array $p): void
    {
        [, $eventId] = self::ctx();
        $pay  = Guards::owned('payments', Guards::intParam($p), $eventId);
        $in = [
            'item_id' => Request::input('item_id', $pay['item_id']),
            'label'   => (string) Request::input('label', $pay['label']),
            'amount'  => Request::input('amount', $pay['amount']),
            'paid_at' => Request::input('paid_at', $pay['paid_at']),
            'method'  => (string) Request::input('method', $pay['method']),
            'payer'   => (string) Request::input('payer', $pay['payer']),
            'note'    => (string) Request::input('note', $pay['note']),
        ];
        $errors = Validator::make($in, [
            'label'   => 'required|max:150',
            'amount'  => 'required|money',
            'paid_at' => 'required|date',
            'method'  => 'in:transfer,tunai,kartu_debit,ewallet,kredit',
            'payer'   => 'max:80',
            'note'    => 'max:255',
        ]);
        $itemId = null;
        if ($in['item_id'] !== null && $in['item_id'] !== '') {
            $itemId = (int) Guards::owned('items', Money::int($in['item_id']), $eventId)['id'];
        }
        if ($errors !== [] || Money::parse($in['amount']) <= 0) {
            $errors['amount'] ??= (Money::parse($in['amount']) <= 0 ? 'Nominal harus lebih besar dari nol.' : null);
            Response::error('Periksa isian pembayaran.', 422, ['fields' => array_filter($errors)]);
            return;
        }

        Database::update('payments', [
            'item_id' => $itemId,
            'label'   => trim($in['label']),
            'amount'  => Money::parse($in['amount']),
            'paid_at' => Money::dateOrNull($in['paid_at']),
            'method'  => $in['method'],
            'payer'   => $in['payer'] !== '' ? trim($in['payer']) : null,
            'note'    => $in['note'] !== '' ? trim($in['note']) : null,
        ], 'id = ?', [(int) $pay['id']]);

        self::syncItemStatus($itemId);
        self::syncItemStatus($pay['item_id'] !== null ? (int) $pay['item_id'] : null);
        Response::json(['ok' => true, 'summary' => Calculator::summary($eventId)]);
    }

    /** DELETE /api/payments/{id} */
    public static function destroy(array $p): void
    {
        [, $eventId] = self::ctx();
        $pay = Guards::owned('payments', Guards::intParam($p), $eventId);
        Database::run('DELETE FROM payments WHERE id = ?', [(int) $pay['id']]);
        self::syncItemStatus($pay['item_id'] !== null ? (int) $pay['item_id'] : null);
        Response::json(['ok' => true, 'summary' => Calculator::summary($eventId)]);
    }

    /** Status item mengikuti total pembayaran (lunas bila membayar penuh). */
    private static function syncItemStatus(?int $itemId): void
    {
        if (!$itemId) {
            return;
        }
        $item = Database::one('SELECT * FROM items WHERE id = ?', [$itemId]);
        if (!$item) {
            return;
        }
        $total = Calculator::itemTotal($item);
        $paid  = (float) Database::scalar('SELECT COALESCE(SUM(amount),0) FROM payments WHERE item_id = ?', [$itemId]);
        if ($total > 0 && $paid >= $total - 0.01) {
            Database::update('items', ['status' => 'lunas'], 'id = ?', [$itemId]);
        }
    }
}
