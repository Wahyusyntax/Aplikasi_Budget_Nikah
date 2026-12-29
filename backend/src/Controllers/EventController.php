<?php

declare(strict_types=1);

namespace BudgetNikah\Controllers;

use BudgetNikah\Support\Auth;
use BudgetNikah\Support\Calculator;
use BudgetNikah\Support\Database;
use BudgetNikah\Support\EventDefaults;
use BudgetNikah\Support\Guards;
use BudgetNikah\Support\Money;
use BudgetNikah\Support\Request;
use BudgetNikah\Support\Response;
use BudgetNikah\Support\Validator;
use BudgetNikah\Support\Xlsx;

final class EventController
{
    /** GET /api/events */
    public static function index(array $_ = []): void
    {
        $user  = Auth::user();
        $rows  = Database::all('SELECT * FROM events WHERE user_id = ? ORDER BY updated_at DESC, id DESC', [$user['id']]);
        $out   = [];
        foreach ($rows as $r) {
            $id   = (int) $r['id'];
            $item = Database::one(
                'SELECT COALESCE(SUM(qty * unit_price), 0) AS itemized, COUNT(*) AS n
                   FROM items WHERE event_id = ?', [$id]
            );
            $paid = (float) Database::scalar('SELECT COALESCE(SUM(amount), 0) FROM payments WHERE event_id = ?', [$id]);
            $plan = (float) Database::scalar('SELECT COALESCE(SUM(planned_amount), 0) FROM categories WHERE event_id = ?', [$id]);
            $done = (int) Database::scalar('SELECT COUNT(*) FROM checklist WHERE event_id = ? AND done = 1', [$id]);
            $tasks = (int) Database::scalar('SELECT COUNT(*) FROM checklist WHERE event_id = ?', [$id]);

            $out[] = array_merge(
                Money::hydrate($r, ['total_budget'], ['id', 'guest_target']),
                [
                    'planned'  => round($plan, 2),
                    'itemized' => round((float) ($item['itemized'] ?? 0), 2),
                    'paid'     => round($paid, 2),
                    'item_count' => (int) ($item['n'] ?? 0),
                    'task_done'  => $done,
                    'task_total' => $tasks,
                ]
            );
        }
        Response::json(['ok' => true, 'events' => $out]);
    }

    /** POST /api/events */
    public static function store(array $_ = []): void
    {
        $user = Auth::user();
        $data = [
            'title'          => (string) Request::input('title', ''),
            'bride'          => (string) Request::input('bride_name', ''),
            'groom'          => (string) Request::input('groom_name', ''),
            'akad_date'      => Request::input('akad_date'),
            'reception_date' => Request::input('reception_date'),
            'venue'          => (string) Request::input('venue', ''),
            'city'           => (string) Request::input('city', ''),
            'guest_target'   => Request::input('guest_target', 0),
            'total_budget'   => Request::input('total_budget', 0),
        ];

        $errors = Validator::make($data, [
            'title'          => 'required|max:120',
            'bride'          => 'max:80',
            'groom'          => 'max:80',
            'akad_date'      => 'date',
            'reception_date' => 'date',
            'venue'          => 'max:150',
            'city'           => 'max:80',
            'guest_target'   => 'int|money',
            'total_budget'   => 'money',
        ]);
        if ($errors !== []) {
            Response::error('Periksa kembali isian acara.', 422, ['fields' => $errors]);
            return;
        }

        $withTemplate = filter_var(Request::input('use_template', true), FILTER_VALIDATE_BOOLEAN);
        $eventId = EventDefaults::createForUser((int) $user['id'], (string) $user['name'], $data, $withTemplate);

        Response::json(['ok' => true, 'id' => $eventId, 'summary' => Calculator::summary($eventId)], 201);
    }

    /** GET /api/events/{id} */
    public static function show(array $p): void
    {
        $user = Auth::user();
        Guards::event(Guards::intParam($p), (int) $user['id']);
        Response::json(['ok' => true, 'summary' => Calculator::summary(Guards::intParam($p))]);
    }

    /** GET /api/events/{id}/summary */
    public static function summary(array $p): void
    {
        $user = Auth::user();
        $id   = Guards::intParam($p);
        Guards::event($id, (int) $user['id']);
        $sum = Calculator::summary($id);
        Response::json(['ok' => true, 'summary' => $sum, 'insights' => Calculator::insights($sum)]);
    }

    /** PUT /api/events/{id} */
    public static function update(array $p): void
    {
        $user  = Auth::user();
        $event = Guards::event(Guards::intParam($p), (int) $user['id']);
        $id    = (int) $event['id'];

        $data = [
            'title'          => (string) Request::input('title', $event['title']),
            'bride'          => (string) Request::input('bride_name', $event['bride_name']),
            'groom'          => (string) Request::input('groom_name', $event['groom_name']),
            'akad_date'      => Request::input('akad_date', $event['akad_date']),
            'reception_date' => Request::input('reception_date', $event['reception_date']),
            'venue'          => (string) Request::input('venue', $event['venue']),
            'city'           => (string) Request::input('city', $event['city']),
            'guest_target'   => Request::input('guest_target', $event['guest_target']),
            'total_budget'   => Request::input('total_budget', $event['total_budget']),
        ];

        $errors = Validator::make($data, [
            'title'          => 'required|max:120',
            'bride'          => 'max:80',
            'groom'          => 'max:80',
            'akad_date'      => 'date',
            'reception_date' => 'date',
            'venue'          => 'max:150',
            'city'           => 'max:80',
            'guest_target'   => 'money',
            'total_budget'   => 'money',
        ]);
        if ($errors !== []) {
            Response::error('Periksa kembali isian acara.', 422, ['fields' => $errors]);
            return;
        }

        $guests = Money::int($data['guest_target']);
        $old    = (int) $event['guest_target'];
        $newGuestsChanged = $guests !== $old;

        Database::update('events', [
            'title'          => trim($data['title']),
            'bride_name'     => $data['bride'] !== '' ? $data['bride'] : null,
            'groom_name'     => $data['groom'] !== '' ? $data['groom'] : null,
            'akad_date'      => Money::dateOrNull($data['akad_date']),
            'reception_date' => Money::dateOrNull($data['reception_date']),
            'venue'          => $data['venue'] !== '' ? $data['venue'] : null,
            'city'           => $data['city'] !== '' ? $data['city'] : null,
            'guest_target'   => $guests,
            'total_budget'   => Money::parse($data['total_budget']),
        ], 'id = ?', [$id]);

        // Bila jumlah tamu diubah, skalakan qty item berbasis pax agar tetap konsisten.
        if ($newGuestsChanged && $guests > 0 && $old > 0) {
            Database::run(
                'UPDATE items SET qty = ROUND(qty * ? / ?, 2) WHERE event_id = ? AND unit = "pax"',
                [$guests, $old, $id]
            );
        }

        Response::json(['ok' => true, 'summary' => Calculator::summary($id)]);
    }

    /** DELETE /api/events/{id} */
    public static function destroy(array $p): void
    {
        $user  = Auth::user();
        $event = Guards::event(Guards::intParam($p), (int) $user['id']);
        Database::run('DELETE FROM events WHERE id = ?', [(int) $event['id']]);
        Response::json(['ok' => true]);
    }

    /**
     * POST /api/events/{id}/duplicate — salin acara beserta kategori, item,
     * pembagi biaya, dan checklist (tanpa riwayat pembayaran).
     */
    public static function duplicate(array $p): void
    {
        $user  = Auth::user();
        $event = Guards::event(Guards::intParam($p), (int) $user['id']);
        $srcId = (int) $event['id'];
        $pdo   = Database::pdo();

        try {
            $pdo->beginTransaction();

            $newId = Database::insert('events', [
                'user_id'        => (int) $user['id'],
                'title'          => mb_substr(trim((string) Request::input('title', $event['title'] . ' (salinan)')), 0, 120),
                'bride_name'     => $event['bride_name'],
                'groom_name'     => $event['groom_name'],
                'akad_date'      => $event['akad_date'],
                'reception_date' => $event['reception_date'],
                'venue'          => $event['venue'],
                'city'           => $event['city'],
                'guest_target'   => (int) $event['guest_target'],
                'total_budget'   => $event['total_budget'],
                'notes'          => $event['notes'],
            ]);

            $catMap = [];
            foreach (Database::all('SELECT * FROM categories WHERE event_id = ?', [$srcId]) as $c) {
                $catMap[(int) $c['id']] = Database::insert('categories', [
                    'event_id'       => $newId,
                    'name'           => $c['name'],
                    'color'          => $c['color'],
                    'planned_amount' => $c['planned_amount'],
                    'sort_order'     => (int) $c['sort_order'],
                ]);
            }

            foreach (Database::all('SELECT * FROM items WHERE event_id = ?', [$srcId]) as $i) {
                Database::insert('items', [
                    'event_id'    => $newId,
                    'category_id' => $catMap[(int) $i['category_id']] ?? null,
                    'name'        => $i['name'],
                    'vendor'      => $i['vendor'],
                    'unit'        => $i['unit'],
                    'qty'         => $i['qty'],
                    'unit_price'  => $i['unit_price'],
                    'is_required' => (int) $i['is_required'],
                    'status'      => $i['status'],
                    'due_date'    => $i['due_date'],
                    'notes'       => $i['notes'],
                ]);
            }

            foreach (Database::all('SELECT * FROM funders WHERE event_id = ?', [$srcId]) as $f) {
                Database::insert('funders', [
                    'event_id'      => $newId,
                    'name'          => $f['name'],
                    'relation'      => $f['relation'],
                    'share_percent' => $f['share_percent'],
                    'paid_amount'   => 0,
                    'note'          => $f['note'],
                ]);
            }

            foreach (Database::all('SELECT * FROM checklist WHERE event_id = ?', [$srcId]) as $t) {
                Database::insert('checklist', [
                    'event_id'   => $newId,
                    'title'      => $t['title'],
                    'category'   => $t['category'],
                    'due_date'   => $t['due_date'],
                    'done'       => 0,
                    'sort_order' => (int) $t['sort_order'],
                ]);
            }

            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        Response::json(['ok' => true, 'id' => $newId, 'summary' => Calculator::summary((int) $newId)], 201);
    }
}
