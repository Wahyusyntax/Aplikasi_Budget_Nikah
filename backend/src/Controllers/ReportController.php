<?php

declare(strict_types=1);

namespace BudgetNikah\Controllers;

use BudgetNikah\Support\Auth;
use BudgetNikah\Support\Database;
use BudgetNikah\Support\Guards;
use BudgetNikah\Support\Money;
use BudgetNikah\Support\Request;
use BudgetNikah\Support\Response;
use BudgetNikah\Support\Templates;
use BudgetNikah\Support\Validator;
use BudgetNikah\Support\Xlsx;

final class ReportController
{
    /** GET /api/templates — preset kategori & timeline untuk form "dari nol". */
    public static function templates(array $_ = []): void
    {
        Response::json(['ok' => true, 'categories' => Templates::categories(), 'checklist' => Templates::checklist()]);
    }

    /**
     * POST /api/events/{id}/apply-template — isi kategori+item preset
     * (menimpa yang ada hanya bila kosong, kecuali replace=true).
     */
    public static function applyTemplate(array $p): void
    {
        $user = Auth::user();
        $id   = Guards::intParam($p);
        $event = Guards::event($id, (int) $user['id']);

        $replace = filter_var(Request::input('replace', false), FILTER_VALIDATE_BOOLEAN);
        if ($replace) {
            Database::run('DELETE FROM categories WHERE event_id = ?', [$id]);
        }
        if ((int) Database::scalar('SELECT COUNT(*) FROM categories WHERE event_id = ?', [$id]) > 0) {
            Response::error('Acara ini sudah punya kategori. Gunakan replace=true untuk menimpa.', 409);
            return;
        }

        $budget = Money::parse($event['total_budget']);
        $guests = (int) $event['guest_target'];
        $sort   = 0;
        foreach (Templates::categories() as $cat) {
            $sum = 0.0;
            foreach ($cat['items'] as $i) {
                $qty = ($i['unit'] === 'pax' && $guests > 0) ? $guests : $i['qty'];
                $sum += $qty * $i['price'];
            }
            $planned = $budget > 0 ? round($budget * $cat['percent'] / 100, 2) : round($sum, 2);
            $catId   = Database::insert('categories', [
                'event_id'       => $id,
                'name'           => $cat['name'],
                'color'          => $cat['color'],
                'planned_amount' => $planned,
                'sort_order'     => ++$sort,
            ]);
            foreach ($cat['items'] as $i) {
                $qty = ($i['unit'] === 'pax' && $guests > 0) ? $guests : $i['qty'];
                Database::insert('items', [
                    'event_id'    => $id,
                    'category_id' => $catId,
                    'name'        => $i['name'],
                    'vendor'      => $i['vendor'],
                    'unit'        => $i['unit'],
                    'qty'         => $qty,
                    'unit_price'  => $i['price'],
                    'is_required' => $i['required'] ? 1 : 0,
                    'status'      => 'rencana',
                ]);
            }
        }
        Response::json(['ok' => true, 'summary' => \BudgetNikah\Support\Calculator::summary($id)]);
    }

    /**
     * GET /api/events/{id}/export.xlsx — laporan lengkap 5 sheet.
     */
    public static function export(array $p): void
    {
        $user  = Auth::user();
        $id    = Guards::intParam($p);
        Guards::event($id, (int) $user['id']);
        $sum   = \BudgetNikah\Support\Calculator::summary($id);
        $t     = $sum['totals'];
        $xlsx  = new Xlsx();

        // ---- Sheet 1: Ringkasan
        $rows = [
            [['v' => 'RENCANA ANGGARAN PERNIKAHAN', 's' => Xlsx::S_TITLE], ''],
            [['v' => 'Acara', 's' => Xlsx::S_BOLD], $sum['event']['title']],
            [['v' => 'Tanggal akad', 's' => Xlsx::S_BOLD], $sum['event']['akad_date'] ?? '-'],
            [['v' => 'Tanggal resepsi', 's' => Xlsx::S_BOLD], $sum['event']['reception_date'] ?? '-'],
            [['v' => 'Tempat', 's' => Xlsx::S_BOLD], trim(($sum['event']['venue'] ?? '') . ' ' . ($sum['event']['city'] ?? '')) ?: '-'],
            [['v' => 'Target tamu', 's' => Xlsx::S_BOLD], $sum['event']['guest_target']],
            [['v' => 'Dicetak', 's' => Xlsx::S_BOLD], date('Y-m-d H:i')],
            [],
            ['KEUANGAN', ''],
            [['v' => 'Uraian', 's' => Xlsx::S_HEADER], ['v' => 'Nilai (Rp)', 's' => Xlsx::S_HEADER], ['v' => 'Keterangan', 's' => Xlsx::S_HEADER]],
            ['Pagu total (plafon)', ['v' => $t['total_budget'], 's' => Xlsx::S_MONEY], 'Plafon yang disepakati'],
            ['Total pagu kategori', ['v' => $t['planned'], 's' => Xlsx::S_MONEY], 'Penjumlahan pagu per kategori'],
            ['Total rincian item', ['v' => $t['itemized'], 's' => Xlsx::S_MONEY], 'Hasil qty x harga semua item'],
            ['Sudah dibayar', ['v' => $t['paid'], 's' => Xlsx::S_MONEY], $t['paid_percent'] . '% dari rincian'],
            ['Sisa pembayaran', ['v' => $t['remaining'], 's' => Xlsx::S_MONEY], 'Kewajiban vendor ke depan'],
            ['Selisih vs pagu', ['v' => $t['budget_gap'], 's' => Xlsx::S_MONEY], $t['budget_gap'] >= 0 ? 'Masih di bawah pagu' : 'MELEBIHI PAGU'],
            ['Wajib (prioritas)', ['v' => $t['required_total'], 's' => Xlsx::S_MONEY], 'Item wajib ada'],
            ['Opsional', ['v' => $t['optional_total'], 's' => Xlsx::S_MONEY], 'Bisa dipangkas bila menipis'],
            ['Komitmen vendor (deal/lunas)', ['v' => $t['committed'], 's' => Xlsx::S_MONEY], 'Sudah tidak bisa dibatalkan'],
            ['Biaya per tamu', ['v' => $t['per_guest_cost'], 's' => Xlsx::S_MONEY], 'Rincian item / target tamu'],
            [],
            ['PERKEMBANGAN', ''],
            [['v' => 'Item anggaran', 's' => Xlsx::S_HEADER], ['v' => 'Jumlah', 's' => Xlsx::S_HEADER]],
            ['Total item', $t['item_count']],
            ['Item belum dibayar', $t['unpaid_items']],
            ['Kategori melebihi pagu', $t['over_categories']],
            ['Status rencana / negosiasi / deal / lunas', $sum['status_counts']['rencana'] . ' / ' . $sum['status_counts']['negosiasi'] . ' / ' . $sum['status_counts']['deal'] . ' / ' . $sum['status_counts']['lunas']],
            ['Checklist selesai', $sum['progress']['task_done'] . ' dari ' . $sum['progress']['task_total'] . ' (' . $sum['progress']['percent'] . '%)'],
            ['Tugas terlambat', $sum['progress']['task_late']],
            ['Hitung mundur (hari)', $t['days_left'] ?? '-'],
        ];
        $xlsx->sheet('Ringkasan', $rows, [34, 20, 30]);

        // ---- Sheet 2: Kategori
        $catRows = [[
            ['v' => 'Kategori', 's' => Xlsx::S_HEADER], ['v' => 'Pagu (Rp)', 's' => Xlsx::S_HEADER],
            ['v' => 'Rincian item (Rp)', 's' => Xlsx::S_HEADER], ['v' => 'Terbayar (Rp)', 's' => Xlsx::S_HEADER],
            ['v' => 'Selisih (Rp)', 's' => Xlsx::S_HEADER], ['v' => 'Pakai pagu', 's' => Xlsx::S_HEADER],
            ['v' => 'Bobot', 's' => Xlsx::S_HEADER], ['v' => 'Jumlah item', 's' => Xlsx::S_HEADER],
        ]];
        foreach ($sum['categories'] as $c) {
            $catRows[] = [
                $c['name'],
                ['v' => $c['planned_amount'], 's' => Xlsx::S_MONEY],
                ['v' => $c['itemized'], 's' => Xlsx::S_MONEY],
                ['v' => $c['paid'], 's' => Xlsx::S_MONEY],
                ['v' => $c['variance'], 's' => Xlsx::S_MONEY],
                ['v' => $c['used_percent'] / 100, 's' => Xlsx::S_PCT],
                ['v' => $c['share_percent'] / 100, 's' => Xlsx::S_PCT],
                $c['item_count'],
            ];
        }
        $catRows[] = [
            ['v' => 'TOTAL', 's' => Xlsx::S_BOLD],
            ['v' => $t['planned'], 's' => Xlsx::S_TOTAL],
            ['v' => $t['itemized'], 's' => Xlsx::S_TOTAL],
            ['v' => $t['paid'], 's' => Xlsx::S_TOTAL],
            ['v' => round($t['planned'] - $t['itemized'], 2), 's' => Xlsx::S_TOTAL],
            '', '', $t['item_count'],
        ];
        $xlsx->sheet('Kategori', $catRows, [28, 16, 18, 16, 16, 12, 10, 11]);

        // ---- Sheet 3: Item
        $itemRows = [[
            ['v' => 'Kategori', 's' => Xlsx::S_HEADER], ['v' => 'Item', 's' => Xlsx::S_HEADER],
            ['v' => 'Vendor', 's' => Xlsx::S_HEADER], ['v' => 'Unit', 's' => Xlsx::S_HEADER],
            ['v' => 'Qty', 's' => Xlsx::S_HEADER], ['v' => 'Harga satuan', 's' => Xlsx::S_HEADER],
            ['v' => 'Subtotal', 's' => Xlsx::S_HEADER], ['v' => 'Terbayar', 's' => Xlsx::S_HEADER],
            ['v' => 'Sisa', 's' => Xlsx::S_HEADER], ['v' => 'Status', 's' => Xlsx::S_HEADER],
            ['v' => 'Prioritas', 's' => Xlsx::S_HEADER], ['v' => 'Jatuh tempo', 's' => Xlsx::S_HEADER],
            ['v' => 'Catatan', 's' => Xlsx::S_HEADER],
        ]];
        $catName = [];
        foreach ($sum['categories'] as $c) {
            $catName[(int) $c['id']] = $c['name'];
        }
        foreach ($sum['items'] as $i) {
            $itemRows[] = [
                $catName[(int) $i['category_id']] ?? '(tanpa kategori)',
                $i['name'],
                $i['vendor'] ?? '',
                $i['unit'],
                (float) $i['qty'],
                ['v' => $i['unit_price'], 's' => Xlsx::S_MONEY],
                ['v' => $i['total'], 's' => Xlsx::S_MONEY],
                ['v' => $i['paid'], 's' => Xlsx::S_MONEY],
                ['v' => $i['remaining'], 's' => Xlsx::S_MONEY],
                $i['status'],
                (int) $i['is_required'] === 1 ? 'Wajib' : 'Opsional',
                $i['due_date'] ?? '',
                $i['notes'] ?? '',
            ];
        }
        $xlsx->sheet('Item Anggaran', $itemRows, [24, 30, 22, 9, 8, 14, 15, 14, 14, 11, 10, 12, 26]);

        // ---- Sheet 4: Pembayaran
        $payRows = [[
            ['v' => 'Tanggal', 's' => Xlsx::S_HEADER], ['v' => 'Uraian', 's' => Xlsx::S_HEADER],
            ['v' => 'Item', 's' => Xlsx::S_HEADER], ['v' => 'Nominal', 's' => Xlsx::S_HEADER],
            ['v' => 'Metode', 's' => Xlsx::S_HEADER], ['v' => 'Sumber dana', 's' => Xlsx::S_HEADER],
            ['v' => 'Catatan', 's' => Xlsx::S_HEADER],
        ]];
        foreach ($sum['payments'] as $pay) {
            $payRows[] = [
                ['v' => $pay['paid_at'], 's' => Xlsx::S_DATE],
                $pay['label'],
                $pay['item_name'] ?? '',
                ['v' => $pay['amount'], 's' => Xlsx::S_MONEY],
                $pay['method'],
                $pay['payer'] ?? '',
                $pay['note'] ?? '',
            ];
        }
        $payRows[] = [['v' => 'TOTAL', 's' => Xlsx::S_BOLD], '', '', ['v' => $t['paid'], 's' => Xlsx::S_TOTAL], '', '', ''];
        $xlsx->sheet('Pembayaran', $payRows, [12, 32, 28, 16, 12, 18, 26]);

        // ---- Sheet 5: Pembagi biaya + checklist
        $mixRows = [[
            ['v' => 'Pihak', 's' => Xlsx::S_HEADER], ['v' => 'Relasi', 's' => Xlsx::S_HEADER],
            ['v' => 'Persentase', 's' => Xlsx::S_HEADER], ['v' => 'Alokasi (Rp)', 's' => Xlsx::S_HEADER],
            ['v' => 'Sudah disetor', 's' => Xlsx::S_HEADER], ['v' => 'Kekurangan', 's' => Xlsx::S_HEADER],
        ]];
        foreach ($sum['funders'] as $f) {
            $mixRows[] = [
                $f['name'], $f['relation'],
                ['v' => $f['share_percent'] / 100, 's' => Xlsx::S_PCT],
                ['v' => $f['allocation'], 's' => Xlsx::S_MONEY],
                ['v' => $f['paid_amount'], 's' => Xlsx::S_MONEY],
                ['v' => $f['remaining'], 's' => Xlsx::S_MONEY],
            ];
        }
        $mixRows[] = [];
        $mixRows[] = [['v' => 'CHECKLIST PERSIAPAN', 's' => Xlsx::S_TITLE], '', '', '', '', ''];
        $mixRows[] = [
            ['v' => 'Jatuh tempo', 's' => Xlsx::S_HEADER], ['v' => 'Tugas', 's' => Xlsx::S_HEADER],
            ['v' => 'Kelompok', 's' => Xlsx::S_HEADER], ['v' => 'Status', 's' => Xlsx::S_HEADER],
            ['v' => 'Selesai', 's' => Xlsx::S_HEADER], ['v' => 'H-', 's' => Xlsx::S_HEADER],
        ];
        foreach ($sum['checklist'] as $c) {
            $mixRows[] = [
                ['v' => $c['due_date'] ?? '', 's' => Xlsx::S_DATE],
                $c['title'], $c['category'],
                (int) $c['done'] === 1 ? 'Selesai' : 'Belum',
                $c['done_at'] ?? '',
                $c['due_date'] ? (int) (new \DateTimeImmutable('today'))->diff(new \DateTimeImmutable((string) $c['due_date']))->format('%r%a') : '',
            ];
        }
        $xlsx->sheet('Beban & Checklist', $mixRows, [16, 46, 18, 14, 18, 12]);

        $file = $xlsx->tempFile('laporan-anggaran');
        if (!is_file($file)) {
            Response::error('Gagal membuat berkas laporan. Pastikan ekstensi "zip" aktif di PHP.', 500);
            return;
        }

        $safe = preg_replace('/[^A-Za-z0-9_-]+/', '-', $sum['event']['title']) ?? 'anggaran';
        header('Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        header('Content-Disposition: attachment; filename="laporan-' . mb_substr($safe, 0, 40) . '.xlsx"');
        header('Content-Length: ' . filesize($file));
        header('Cache-Control: no-store');
        readfile($file);
        @unlink($file);
        exit;
    }
}
