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
use BudgetNikah\Support\Templates;
use BudgetNikah\Support\Validator;

final class ChecklistController
{
    private static function ctx(): array
    {
        $user    = Auth::user();
        $eventId = Money::int(Request::input('event_id', Request::query('event_id', 0)), 0);
        if ($eventId <= 0) {
            $eventId = Guards::activeEventId((int) $user['id']) ?? 0;
        }
        return [(int) $user['id'], (int) Guards::event($eventId, (int) $user['id'])['id']];
    }

    /** POST /api/checklist */
    public static function store(array $_ = []): void
    {
        [, $eventId] = self::ctx();
        $in = [
            'title'    => (string) Request::input('title', ''),
            'category' => (string) Request::input('category', 'Umum'),
            'due_date' => Request::input('due_date'),
        ];
        $errors = Validator::make($in, ['title' => 'required|max:200', 'category' => 'max:60', 'due_date' => 'date']);
        if ($errors !== []) {
            Response::error('Periksa isian tugas.', 422, ['fields' => $errors]);
            return;
        }
        $id = Database::insert('checklist', [
            'event_id'   => $eventId,
            'title'      => trim($in['title']),
            'category'   => $in['category'] !== '' ? trim($in['category']) : 'Umum',
            'due_date'   => Money::dateOrNull($in['due_date']),
            'done'       => 0,
            'sort_order' => Money::int(Request::input('sort_order', 999), 999),
        ]);
        Response::json(['ok' => true, 'id' => $id, 'summary' => Calculator::summary($eventId)], 201);
    }

    /** PUT /api/checklist/{id} — juga dipakai untuk toggle selesai. */
    public static function update(array $p): void
    {
        [, $eventId] = self::ctx();
        $row = Guards::owned('checklist', Guards::intParam($p), $eventId);

        $in = [
            'title'    => (string) Request::input('title', $row['title']),
            'category' => (string) Request::input('category', $row['category']),
            'due_date' => Request::input('due_date', $row['due_date']),
        ];
        $errors = Validator::make($in, ['title' => 'required|max:200', 'category' => 'max:60', 'due_date' => 'date']);
        if ($errors !== []) {
            Response::error('Periksa isian tugas.', 422, ['fields' => $errors]);
            return;
        }

        $data = [
            'title'    => trim($in['title']),
            'category' => $in['category'] !== '' ? trim($in['category']) : 'Umum',
            'due_date' => Money::dateOrNull($in['due_date']),
        ];
        if (Request::input('done') !== null) {
            $done                = Money::int(Request::input('done'), 0) === 1 ? 1 : 0;
            $data['done']        = $done;
            $data['done_at']     = $done === 1 ? date('Y-m-d H:i:s') : null;
        }

        Database::update('checklist', $data, 'id = ?', [(int) $row['id']]);
        Response::json(['ok' => true, 'summary' => Calculator::summary($eventId)]);
    }

    /** POST /api/checklist/{id}/toggle */
    public static function toggle(array $p): void
    {
        [, $eventId] = self::ctx();
        $row  = Guards::owned('checklist', Guards::intParam($p), $eventId);
        $done = (int) $row['done'] === 1 ? 0 : 1;
        Database::update('checklist', ['done' => $done, 'done_at' => $done === 1 ? date('Y-m-d H:i:s') : null], 'id = ?', [(int) $row['id']]);
        Response::json(['ok' => true, 'done' => $done, 'summary' => Calculator::summary($eventId)]);
    }

    /** DELETE /api/checklist/{id} */
    public static function destroy(array $p): void
    {
        [, $eventId] = self::ctx();
        $row = Guards::owned('checklist', Guards::intParam($p), $eventId);
        Database::run('DELETE FROM checklist WHERE id = ?', [(int) $row['id']]);
        Response::json(['ok' => true, 'summary' => Calculator::summary($eventId)]);
    }

    /** POST /api/checklist/reset-from-template */
    public static function fromTemplate(array $_ = []): void
    {
        [, $eventId] = self::ctx();
        $event = Guards::event($eventId, (int) Auth::id());
        $base  = Money::dateOrNull($event['reception_date']) ?: date('Y-m-d', strtotime('+9 months'));
        foreach (Templates::checklist() as $i => $task) {
            $due = date('Y-m-d', strtotime($base . ' -' . $task['offset'] . ' days'));
            $dupe = Database::scalar('SELECT COUNT(*) FROM checklist WHERE event_id = ? AND title = ?', [$eventId, $task['title']]);
            if ((int) $dupe > 0) {
                continue;
            }
            Database::insert('checklist', [
                'event_id'   => $eventId,
                'title'      => $task['title'],
                'category'   => $task['category'],
                'due_date'   => $due,
                'done'       => 0,
                'sort_order' => $i + 1,
            ]);
        }
        Response::json(['ok' => true, 'summary' => Calculator::summary($eventId)]);
    }
}
