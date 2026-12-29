<?php

declare(strict_types=1);

namespace BudgetNikah\Support;

/**
 * Seluruh perhitungan anggaran dipusatkan di sini supaya API, laporan,
 * dan ekspor XLSX memakai angka yang sama.
 */
final class Calculator
{
    public static function itemTotal(array $item): float
    {
        return round(Money::parse($item['qty'], 0) * Money::parse($item['unit_price'], 0), 2);
    }

    public static function summary(int $eventId): array
    {
        $event = Database::one('SELECT * FROM events WHERE id = ?', [$eventId]);
        if (!$event) {
            return [];
        }

        $items = Database::all('SELECT * FROM items WHERE event_id = ? ORDER BY category_id, id', [$eventId]);
        $cats  = Database::all('SELECT * FROM categories WHERE event_id = ? ORDER BY sort_order, id', [$eventId]);
        $pays  = Database::all(
            'SELECT py.*, it.name AS item_name
               FROM payments py
               LEFT JOIN items it ON it.id = py.item_id
              WHERE py.event_id = ?
              ORDER BY py.paid_at DESC, py.id DESC', [$eventId]
        );
        $fun   = Database::all('SELECT * FROM funders WHERE event_id = ? ORDER BY id', [$eventId]);
        $task  = Database::all('SELECT * FROM checklist WHERE event_id = ? ORDER BY due_date, sort_order, id', [$eventId]);

        $paidByItem = [];
        $paidTotal  = 0.0;
        $paidByCat  = [];
        $monthly    = [];
        foreach ($pays as $p) {
            $amount      = Money::parse($p['amount']);
            $paidTotal   = round($paidTotal + $amount, 2);
            $iid         = (int) $p['item_id'];
            $paidByItem[$iid] = round(($paidByItem[$iid] ?? 0) + $amount, 2);

            $m = substr((string) $p['paid_at'], 0, 7);
            $monthly[$m] = round(($monthly[$m] ?? 0) + $amount, 2);
        }

        $itemizedByCat = [];
        $itemizedTotal = 0.0;
        $requiredTotal = 0.0;
        $optionalTotal = 0.0;
        $dealTotal     = 0.0;
        $statusCount   = ['rencana' => 0, 'negosiasi' => 0, 'deal' => 0, 'lunas' => 0];

        $itemRows = [];
        foreach ($items as $it) {
            $total = self::itemTotal($it);
            $paid  = $paidByItem[(int) $it['id']] ?? 0.0;

            $itemizedTotal = round($itemizedTotal + $total, 2);
            $cid           = (int) $it['category_id'];
            $itemizedByCat[$cid] = round(($itemizedByCat[$cid] ?? 0) + $total, 2);
            $paidByCat[$cid]     = round(($paidByCat[$cid] ?? 0) + $paid, 2);

            if ((int) $it['is_required'] === 1) {
                $requiredTotal = round($requiredTotal + $total, 2);
            } else {
                $optionalTotal = round($optionalTotal + $total, 2);
            }
            $st = (string) $it['status'];
            $statusCount[$st] = ($statusCount[$st] ?? 0) + 1;
            if (in_array($st, ['deal', 'lunas'], true)) {
                $dealTotal = round($dealTotal + $total, 2);
            }

            $itemRows[] = array_merge(
                Money::hydrate($it, ['qty', 'unit_price'], ['id', 'event_id', 'category_id', 'is_required']),
                [
                    'total'         => $total,
                    'paid'          => $paid,
                    'remaining'     => round(max(0, $total - $paid), 2),
                    'percent_paid'  => $total > 0 ? round(min(100, $paid / $total * 100), 1) : 0.0,
                    'is_unbudgeted' => $cid === 0,
                ]
            );
        }

        $budget    = Money::parse($event['total_budget']);
        $planned   = 0.0;
        $catRows   = [];
        $overCount = 0;
        foreach ($cats as $c) {
            $cid       = (int) $c['id'];
            $plan      = Money::parse($c['planned_amount']);
            $actual    = $itemizedByCat[$cid] ?? 0.0;
            $planned   = round($planned + $plan, 2);
            $variance  = round($plan - $actual, 2);
            if ($plan > 0 && $actual > $plan) {
                $overCount++;
            }
            $catRows[] = array_merge(Money::hydrate($c, ['planned_amount'], ['id', 'event_id', 'sort_order']), [
                'item_count'   => count(array_filter($items, static fn ($i) => (int) $i['category_id'] === $cid)),
                'itemized'     => $actual,
                'paid'         => $paidByCat[$cid] ?? 0.0,
                'variance'     => $variance,
                'used_percent' => $plan > 0 ? round(min(999, $actual / $plan * 100), 1) : ($actual > 0 ? 100.0 : 0.0),
                'share_percent' => $itemizedTotal > 0 ? round($actual / $itemizedTotal * 100, 1) : 0.0,
            ]);
        }

        $unbudgeted = round($itemizedTotal - array_sum(array_column($catRows, 'itemized')) , 2);

        $guests    = (int) $event['guest_target'];
        $perGuest  = $guests > 0 ? round($itemizedTotal / $guests, 2) : 0.0;

        $refDate = $event['reception_date'] ?: $event['akad_date'];
        $daysLeft = null;
        if ($refDate) {
            $today = new \DateTimeImmutable('today');
            $target = \DateTimeImmutable::createFromFormat('Y-m-d', substr((string) $refDate, 0, 10));
            if ($target) {
                $daysLeft = (int) $today->diff($target)->format('%r%a');
            }
        }

        $doneTasks  = count(array_filter($task, static fn ($t) => (int) $t['done'] === 1));
        $lateTasks  = 0;
        $dueSoon    = 0;
        foreach ($task as $t) {
            if ((int) $t['done'] === 1 || empty($t['due_date'])) {
                continue;
            }
            $due = \DateTimeImmutable::createFromFormat('Y-m-d', substr((string) $t['due_date'], 0, 10));
            if (!$due) {
                continue;
            }
            $diff = (int) (new \DateTimeImmutable('today'))->diff($due)->format('%r%a');
            if ($diff < 0) {
                $lateTasks++;
            } elseif ($diff <= 14) {
                $dueSoon++;
            }
        }

        $funderRows = [];
        $sharePct   = 0.0;
        $fundedPaid = 0.0;
        foreach ($fun as $f) {
            $pct   = Money::parse($f['share_percent']);
            $alloc = round($itemizedTotal * $pct / 100, 2);
            $paidF = Money::parse($f['paid_amount']);
            $sharePct   = round($sharePct + $pct, 2);
            $fundedPaid = round($fundedPaid + $paidF, 2);
            $funderRows[] = array_merge(Money::hydrate($f, ['share_percent', 'paid_amount'], ['id', 'event_id']), [
                'allocation'  => $alloc,
                'remaining'   => round($alloc - $paidF, 2),
                'percent_paid' => $alloc > 0 ? round(min(100, $paidF / $alloc * 100), 1) : 0.0,
            ]);
        }

        return [
            'event'   => Money::hydrate($event, ['total_budget'], ['id', 'guest_target']),
            'totals'  => [
                'total_budget'   => $budget,
                'planned'        => $planned,          // pagu kategori
                'itemized'       => $itemizedTotal,     // hasil rincian item
                'paid'           => $paidTotal,
                'remaining'      => round(max(0, $itemizedTotal - $paidTotal), 2),
                'unpaid_items'   => count(array_filter($itemRows, static fn ($i) => $i['paid'] <= 0)),
                'required_total' => $requiredTotal,
                'optional_total' => $optionalTotal,
                'committed'      => $dealTotal,         // sudah deal/lunas (ikat vendor)
                'budget_gap'     => round($budget - $itemizedTotal, 2),
                'category_gap'   => round($planned - $itemizedTotal, 2),
                'used_percent'   => $budget > 0 ? round(min(999, $itemizedTotal / $budget * 100), 1) : 0.0,
                'paid_percent'   => $itemizedTotal > 0 ? round($paidTotal / $itemizedTotal * 100, 1) : 0.0,
                'item_count'     => count($itemRows),
                'category_count' => count($catRows),
                'over_categories' => $overCount,
                'unbudgeted_total' => $unbudgeted,      // item tanpa kategori
                'per_guest_cost' => $perGuest,
                'days_left'      => $daysLeft,
            ],
            'categories' => $catRows,
            'items'      => $itemRows,
            'payments'   => array_map(static fn ($p) => Money::hydrate($p, ['amount'], ['id', 'event_id', 'item_id']), $pays),
            'monthly'    => $monthly,
            'funders'    => $funderRows,
            'funder_share_total' => $sharePct,
            'funded_paid'        => $fundedPaid,
            'checklist'  => array_map(static fn ($t) => Money::hydrate($t, [], ['id', 'event_id', 'done', 'sort_order']), $task),
            'progress'   => [
                'task_total' => count($task),
                'task_done'  => $doneTasks,
                'task_late'  => $lateTasks,
                'task_due14' => $dueSoon,
                'percent'    => count($task) > 0 ? round($doneTasks / count($task) * 100, 1) : 0.0,
            ],
            'status_counts' => $statusCount,
        ];
    }

    /** Catatan otomatis dari angka: membantu user tahu harus ngapain. */
    public static function insights(array $sum): array
    {
        $t   = $sum['totals'];
        $out = [];

        if ($t['budget_gap'] < 0) {
            $out[] = ['level' => 'danger', 'text' => 'Rincian item melebihi pagu total ' . number_format(abs($t['budget_gap']), 0, ',', '.') . ' rupiah. Kurangi item opsional atau tambah pagu.'];
        } elseif ($t['total_budget'] > 0 && $t['budget_gap'] > 0 && $t['used_percent'] < 80) {
            $out[] = ['level' => 'info', 'text' => 'Masih ada ruang ' . number_format($t['budget_gap'], 0, ',', '.') . ' rupiah di bawah pagu total.'];
        }

        foreach ($sum['categories'] as $c) {
            if ($c['planned_amount'] > 0 && $c['variance'] < 0) {
                $out[] = ['level' => 'danger', 'text' => $c['name'] . ' melewati pagu sebesar ' . number_format(abs($c['variance']), 0, ',', '.') . ' rupiah.'];
            }
        }

        if ($t['unbudgeted_total'] != 0.0) {
            $out[] = ['level' => 'warning', 'text' => 'Ada item tanpa kategori (tidak masuk pagu) senilai ' . number_format($t['unbudgeted_total'], 0, ',', '.') . ' rupiah.'];
        }

        if ($t['committed'] > $t['paid'] && ($t['committed'] - $t['paid']) > 0) {
            $out[] = ['level' => 'warning', 'text' => 'Komitmen vendor yang belum terbayar: ' . number_format($t['committed'] - $t['paid'], 0, ',', '.') . ' rupiah.'];
        }

        if ($t['itemized'] > 0 && $t['paid_percent'] < 50 && $t['days_left'] !== null && $t['days_left'] <= 45 && $t['days_left'] >= 0) {
            $out[] = ['level' => 'danger', 'text' => 'H- ' . $t['days_left'] . ' tetapi baru ' . $t['paid_percent'] . '% dari total anggaran terbayar.'];
        }

        if ($sum['funder_share_total'] < 99.5 || $sum['funder_share_total'] > 100.5) {
            $out[] = ['level' => 'warning', 'text' => 'Total persentase pembagi beban biaya ' . $sum['funder_share_total'] . '% (seharusnya 100%).'];
        }

        if (($sum['progress']['task_late'] ?? 0) > 0) {
            $out[] = ['level' => 'danger', 'text' => $sum['progress']['task_late'] . ' tugas persiapan sudah lewat jatuh tempo.'];
        }
        if (($sum['progress']['task_due14'] ?? 0) > 0) {
            $out[] = ['level' => 'info', 'text' => $sum['progress']['task_due14'] . ' tugas jatuh tempo dalam 14 hari ke depan.'];
        }

        $byValue = $sum['items'];
        usort($byValue, static fn ($a, $b) => $b['total'] <=> $a['total']);
        foreach (array_slice($byValue, 0, 3) as $it) {
            if ($it['paid'] <= 0 && $it['total'] > 0) {
                $out[] = ['level' => 'info', 'text' => 'Item terbesar "' . $it['name'] . '" (' . number_format($it['total'], 0, ',', '.') . ') belum ada pembayaran.'];
            }
        }

        if ($out === []) {
            $out[] = ['level' => 'success', 'text' => 'Tidak ada temuan. Anggaran rapi dan pembayaran sesuai rencana.'];
        }
        return array_slice($out, 0, 12);
    }
}
