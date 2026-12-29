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

final class CategoryController
{
    /** [userId, eventId] — event_id diambil dari body/query, fallback ke acara terakhir. */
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

    /** GET /api/events/{id}/categories */
    public static function index(array $p): void
    {
        $user = Auth::user();
        $id   = Guards::intParam($p);
        Guards::event($id, (int) $user['id']);
        Response::json(['ok' => true, 'categories' => Calculator::summary($id)['categories']]);
    }

    /** POST /api/categories */
    public static function store(array $_ = []): void
    {
        [, $eventId] = self::ctx();
        $data = [
            'name'           => (string) Request::input('name', ''),
            'color'          => (string) Request::input('color', '#6366f1'),
            'planned_amount' => Request::input('planned_amount', 0),
            'sort_order'     => Request::input('sort_order', 99),
        ];
        $errors = Validator::make($data, [
            'name'           => 'required|max:100',
            'color'          => 'color',
            'planned_amount' => 'money',
            'sort_order'     => 'int',
        ]);
        if ($errors !== []) {
            Response::error('Periksa isian kategori.', 422, ['fields' => $errors]);
            return;
        }

        $exists = Database::scalar('SELECT COUNT(*) FROM categories WHERE event_id = ? AND name = ?', [$eventId, trim($data['name'])]);
        if ($exists > 0) {
            Response::error('Kategori dengan nama itu sudah ada di acara ini.', 409);
            return;
        }

        $id = Database::insert('categories', [
            'event_id'       => $eventId,
            'name'           => trim($data['name']),
            'color'          => $data['color'],
            'planned_amount' => Money::parse($data['planned_amount']),
            'sort_order'     => Money::int($data['sort_order'], 99),
        ]);
        Response::json(['ok' => true, 'id' => $id, 'summary' => Calculator::summary($eventId)], 201);
    }

    /** PUT /api/categories/{id} */
    public static function update(array $p): void
    {
        [, $eventId] = self::ctx();
        $cat  = Guards::owned('categories', Guards::intParam($p), $eventId);
        $data = [
            'name'           => (string) Request::input('name', $cat['name']),
            'color'          => (string) Request::input('color', $cat['color']),
            'planned_amount' => Request::input('planned_amount', $cat['planned_amount']),
            'sort_order'     => Request::input('sort_order', $cat['sort_order']),
        ];
        $errors = Validator::make($data, [
            'name'           => 'required|max:100',
            'color'          => 'color',
            'planned_amount' => 'money',
            'sort_order'     => 'int',
        ]);
        if ($errors !== []) {
            Response::error('Periksa isian kategori.', 422, ['fields' => $errors]);
            return;
        }

        Database::update('categories', [
            'name'           => trim($data['name']),
            'color'          => $data['color'],
            'planned_amount' => Money::parse($data['planned_amount']),
            'sort_order'     => Money::int($data['sort_order'], (int) $cat['sort_order']),
        ], 'id = ?', [(int) $cat['id']]);

        Response::json(['ok' => true, 'summary' => Calculator::summary($eventId)]);
    }

    /** DELETE /api/categories/{id} — item terkait menjadi tanpa kategori. */
    public static function destroy(array $p): void
    {
        [, $eventId] = self::ctx();
        $cat = Guards::owned('categories', Guards::intParam($p), $eventId);
        Database::run('DELETE FROM categories WHERE id = ?', [(int) $cat['id']]);
        Response::json(['ok' => true, 'summary' => Calculator::summary($eventId)]);
    }

    /** POST /api/categories/{id}/sync-pagu — samakan pagu dengan total item. */
    public static function syncPlanned(array $p): void
    {
        [, $eventId] = self::ctx();
        $cat = Guards::owned('categories', Guards::intParam($p), $eventId);
        $sum = (float) Database::scalar(
            'SELECT COALESCE(SUM(qty * unit_price), 0) FROM items WHERE category_id = ?',
            [(int) $cat['id']]
        );
        Database::update('categories', ['planned_amount' => round($sum, 2)], 'id = ?', [(int) $cat['id']]);
        Response::json(['ok' => true, 'planned_amount' => round($sum, 2), 'summary' => Calculator::summary($eventId)]);
    }
}
