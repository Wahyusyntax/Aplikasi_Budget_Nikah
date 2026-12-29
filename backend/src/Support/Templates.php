<?php

declare(strict_types=1);

namespace BudgetNikah\Support;

/**
 * Template preset kategori anggaran & timeline persiapan pernikahan.
 * Dipakai saat akun baru dibuat, saat bikin acara baru, dan lewat endpoint /api/templates.
 */
final class Templates
{
    /** @return array<int,array{name:string,color:string,percent:float,items:array<int,array{name:string,unit:string,qty:float,price:float,vendor:?string,required:bool}>}> */
    public static function categories(): array
    {
        return [
            [
                'name' => 'Catering & Konsumsi', 'color' => '#f97316', 'percent' => 30.0,
                'items' => [
                    ['name' => 'Paket prasmanan tamu', 'unit' => 'pax', 'qty' => 500, 'price' => 65000, 'vendor' => null, 'required' => true],
                    ['name' => 'Kue pengantin & dessert', 'unit' => 'set', 'qty' => 1, 'price' => 3500000, 'vendor' => null, 'required' => true],
                    ['name' => 'Snack box panitia', 'unit' => 'box', 'qty' => 40, 'price' => 18000, 'vendor' => null, 'required' => false],
                    ['name' => 'Mineral & air galon', 'unit' => 'dus', 'qty' => 10, 'price' => 65000, 'vendor' => null, 'required' => false],
                ],
            ],
            [
                'name' => 'Gedung & Tempat Acara', 'color' => '#6366f1', 'percent' => 18.0,
                'items' => [
                    ['name' => 'Sewa gedung resepsi', 'unit' => 'sesi', 'qty' => 1, 'price' => 18000000, 'vendor' => null, 'required' => true],
                    ['name' => 'Sewa tenda akad', 'unit' => 'set', 'qty' => 1, 'price' => 2500000, 'vendor' => null, 'required' => true],
                    ['name' => 'Parkir & keamanan', 'unit' => 'paket', 'qty' => 1, 'price' => 800000, 'vendor' => null, 'required' => false],
                ],
            ],
            [
                'name' => 'MUA, Busana & Rias', 'color' => '#ec4899', 'percent' => 10.0,
                'items' => [
                    ['name' => 'Paket MUA akad & resepsi', 'unit' => 'paket', 'qty' => 1, 'price' => 4500000, 'vendor' => null, 'required' => true],
                    ['name' => 'Sewa kebaya & beskap', 'unit' => 'set', 'qty' => 2, 'price' => 2200000, 'vendor' => null, 'required' => true],
                    ['name' => 'Busana keluarga inti', 'unit' => 'set', 'qty' => 4, 'price' => 750000, 'vendor' => null, 'required' => false],
                ],
            ],
            [
                'name' => 'Dekorasi & Bunga', 'color' => '#14b8a6', 'percent' => 8.0,
                'items' => [
                    ['name' => 'Dekor pelaminan', 'unit' => 'set', 'qty' => 1, 'price' => 6500000, 'vendor' => null, 'required' => true],
                    ['name' => 'Backdrop akad', 'unit' => 'set', 'qty' => 1, 'price' => 1800000, 'vendor' => null, 'required' => true],
                    ['name' => 'Bunga segar & gate', 'unit' => 'paket', 'qty' => 1, 'price' => 2200000, 'vendor' => null, 'required' => false],
                ],
            ],
            [
                'name' => 'Dokumentasi', 'color' => '#0ea5e9', 'percent' => 8.0,
                'items' => [
                    ['name' => 'Fotografer (2 orang)', 'unit' => 'paket', 'qty' => 1, 'price' => 4500000, 'vendor' => null, 'required' => true],
                    ['name' => 'Videografer + cinematic', 'unit' => 'paket', 'qty' => 1, 'price' => 5500000, 'vendor' => null, 'required' => true],
                    ['name' => 'Photobooth & cetak instan', 'unit' => 'paket', 'qty' => 1, 'price' => 1500000, 'vendor' => null, 'required' => false],
                ],
            ],
            [
                'name' => 'Undangan & Souvenir', 'color' => '#a855f7', 'percent' => 6.0,
                'items' => [
                    ['name' => 'Undangan digital', 'unit' => 'paket', 'qty' => 1, 'price' => 850000, 'vendor' => null, 'required' => true],
                    ['name' => 'Undangan fisik', 'unit' => 'pcs', 'qty' => 150, 'price' => 12000, 'vendor' => null, 'required' => false],
                    ['name' => 'Souvenir tamu', 'unit' => 'pcs', 'qty' => 150, 'price' => 15000, 'vendor' => null, 'required' => false],
                ],
            ],
            [
                'name' => 'Hiburan & Sound System', 'color' => '#eab308', 'percent' => 5.0,
                'items' => [
                    ['name' => 'Organ tunggal / musik akustik', 'unit' => 'paket', 'qty' => 1, 'price' => 3000000, 'vendor' => null, 'required' => false],
                    ['name' => 'Sound & lighting', 'unit' => 'paket', 'qty' => 1, 'price' => 2500000, 'vendor' => null, 'required' => true],
                ],
            ],
            [
                'name' => 'Acara, MC & Adat', 'color' => '#22c55e', 'percent' => 5.0,
                'items' => [
                    ['name' => 'MC akad & resepsi', 'unit' => 'paket', 'qty' => 1, 'price' => 1800000, 'vendor' => null, 'required' => true],
                    ['name' => 'Penghulu / biaya KUA', 'unit' => 'paket', 'qty' => 1, 'price' => 600000, 'vendor' => null, 'required' => true],
                    ['name' => 'Hiburan hadrah / nasyid', 'unit' => 'paket', 'qty' => 1, 'price' => 1500000, 'vendor' => null, 'required' => false],
                ],
            ],
            [
                'name' => 'Transport & Akomodasi', 'color' => '#64748b', 'percent' => 3.0,
                'items' => [
                    ['name' => 'Mobil pengantin', 'unit' => 'paket', 'qty' => 1, 'price' => 1500000, 'vendor' => null, 'required' => true],
                    ['name' => 'Transport keluarga & panitia', 'unit' => 'paket', 'qty' => 1, 'price' => 1200000, 'vendor' => null, 'required' => false],
                ],
            ],
            [
                'name' => 'Amunisi & Perlengkapan', 'color' => '#78716c', 'percent' => 3.0,
                'items' => [
                    ['name' => 'Amplop & panampi', 'unit' => 'paket', 'qty' => 1, 'price' => 900000, 'vendor' => null, 'required' => true],
                    ['name' => 'Cetak seragam panitia', 'unit' => 'pcs', 'qty' => 20, 'price' => 95000, 'vendor' => null, 'required' => false],
                    ['name' => 'Perlengkapan adat & seserahan', 'unit' => 'paket', 'qty' => 1, 'price' => 2500000, 'vendor' => null, 'required' => false],
                ],
            ],
            [
                'name' => 'Dana Darurat', 'color' => '#ef4444', 'percent' => 4.0,
                'items' => [
                    ['name' => 'Cadangan biaya tak terduga', 'unit' => 'paket', 'qty' => 1, 'price' => 3000000, 'vendor' => null, 'required' => true],
                ],
            ],
        ];
    }

    /** @return array<int,array{title:string,category:string,offset:int}> offset = hari sebelum resepsi (negatif = sesudah) */
    public static function checklist(): array
    {
        return [
            ['title' => 'Sepakati total budget & pembagi beban biaya', 'category' => 'Perencanaan', 'offset' => 365],
            ['title' => 'Kunci tanggal akad & resepsi, booking venue', 'category' => 'Venue', 'offset' => 330],
            ['title' => 'Survei & booking MUA + busana', 'category' => 'Busana', 'offset' => 300],
            ['title' => 'Booking fotografer & videografer', 'category' => 'Dokumentasi', 'offset' => 270],
            ['title' => 'Survei katering + food tasting, kunci jumlah porsi', 'category' => 'Katering', 'offset' => 240],
            ['title' => 'Desain undangan & pilih souvenir', 'category' => 'Undangan', 'offset' => 210],
            ['title' => 'Booking MC, hiburan, sound system', 'category' => 'Acara', 'offset' => 180],
            ['title' => 'Fitting busana kedua & kunci warna dekorasi', 'category' => 'Busana', 'offset' => 150],
            ['title' => 'Daftar KUA, suntik tokso & dokumen nikah', 'category' => 'Legal', 'offset' => 120],
            ['title' => 'Susun rundown acara & tim panitia', 'category' => 'Acara', 'offset' => 90],
            ['title' => 'Finalisasi dekorasi, bunga & pelaminan', 'category' => 'Dekorasi', 'offset' => 60],
            ['title' => 'Cetak undangan & sebar ke tamu', 'category' => 'Undangan', 'offset' => 30],
            ['title' => 'Bayar pelunasan vendor besar (gedung, katering)', 'category' => 'Keuangan', 'offset' => 21],
            ['title' => 'Gladi bersih & koordinasi vendor', 'category' => 'Acara', 'offset' => 14],
            ['title' => 'Cek ulang sisa pembayaran & dana darurat', 'category' => 'Keuangan', 'offset' => 7],
            ['title' => 'Briefing panitia, cek amplop & perlengkapan', 'category' => 'Acara', 'offset' => 1],
            ['title' => 'Hari pernikahan', 'category' => 'Acara', 'offset' => 0],
            ['title' => 'Bayar pelunasan dokumentasi & thank-you vendor', 'category' => 'Keuangan', 'offset' => -7],
            ['title' => 'Rekap realisasi anggaran vs rencana', 'category' => 'Keuangan', 'offset' => -30],
        ];
    }
}
