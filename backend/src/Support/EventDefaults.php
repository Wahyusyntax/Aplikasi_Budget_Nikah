<?php

declare(strict_types=1);

namespace BudgetNikah\Support;

final class EventDefaults
{
    /**
     * Buat event + kategori + item + pembagi biaya + checklist dari template.
     *
     * @param array{title?:string,bride?:?string,groom?:?string,akad_date?:?string,reception_date?:?string,
     *              venue?:?string,city?:?string,guest_target?:int,total_budget?:float} $meta
     */
    public static function createForUser(int $userId, string $name, array $meta = [], bool $withTemplate = true): int
    {
        $budget = Money::parse($meta['total_budget'] ?? 0, 0.0);
        $guests = Money::int($meta['guest_target'] ?? 0, 0);

        $eventId = Database::insert('events', [
            'user_id'        => $userId,
            'title'          => trim($meta['title'] ?? '') !== '' ? trim($meta['title']) : 'Resepsi ' . $name,
            'bride_name'     => $meta['bride'] ?? null,
            'groom_name'     => $meta['groom'] ?? null,
            'akad_date'      => Money::dateOrNull($meta['akad_date'] ?? null),
            'reception_date' => Money::dateOrNull($meta['reception_date'] ?? null),
            'venue'          => $meta['venue'] ?? null,
            'city'           => $meta['city'] ?? null,
            'guest_target'   => $guests,
            'total_budget'   => $budget,
        ]);

        if (!$withTemplate) {
            return $eventId;
        }

        $sort = 0;
        foreach (Templates::categories() as $cat) {
            $planned = $budget > 0
                ? round($budget * $cat['percent'] / 100, 2)
                : self::itemsTotal($cat['items'], $guests);

            $catId = Database::insert('categories', [
                'event_id'       => $eventId,
                'name'           => $cat['name'],
                'color'          => $cat['color'],
                'planned_amount' => $planned,
                'sort_order'     => ++$sort,
            ]);

            foreach ($cat['items'] as $item) {
                $qty = $item['qty'];
                if ($item['unit'] === 'pax' && $guests > 0) {
                    $qty = (float) $guests;
                }
                Database::insert('items', [
                    'event_id'    => $eventId,
                    'category_id' => $catId,
                    'name'        => $item['name'],
                    'vendor'      => $item['vendor'],
                    'unit'        => $item['unit'],
                    'qty'         => $qty,
                    'unit_price'  => $item['price'],
                    'is_required' => $item['required'] ? 1 : 0,
                    'status'      => 'rencana',
                ]);
            }
        }

        foreach ([
            ['Pengantin & Tabungan Bersama', 'pengantin_wanita', 34.0],
            ['Keluarga Calon Istri', 'keluarga_wanita', 33.0],
            ['Keluarga Calon Suami', 'keluarga_pria', 33.0],
        ] as [$label, $relation, $pct]) {
            Database::insert('funders', [
                'event_id'      => $eventId,
                'name'          => $label,
                'relation'      => $relation,
                'share_percent' => $pct,
                'paid_amount'   => 0,
            ]);
        }

        $reception = Money::dateOrNull($meta['reception_date'] ?? null) ?: date('Y-m-d', strtotime('+9 months'));
        foreach (Templates::checklist() as $offset => $task) {
            Database::insert('checklist', [
                'event_id'   => $eventId,
                'title'      => $task['title'],
                'category'   => $task['category'],
                'due_date'   => date('Y-m-d', strtotime($reception . ' -' . $task['offset'] . ' days')),
                'done'       => 0,
                'sort_order' => $offset + 1,
            ]);
        }

        return $eventId;
    }

    private static function itemsTotal(array $items, int $guests): float
    {
        $sum = 0.0;
        foreach ($items as $i) {
            $qty = ($i['unit'] === 'pax' && $guests > 0) ? $guests : $i['qty'];
            $sum += $qty * $i['price'];
        }
        return round($sum, 2);
    }
}
