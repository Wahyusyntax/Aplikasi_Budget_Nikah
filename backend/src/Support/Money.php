<?php

declare(strict_types=1);

namespace BudgetNikah\Support;

final class Money
{
    /** "1.200.000" | "1,200,000" | 1200000 => 1200000.00 */
    public static function parse(mixed $value, float $default = 0.0): float
    {
        if ($value === null || $value === '') {
            return $default;
        }
        if (is_numeric($value)) {
            return round((float) $value, 2);
        }
        $s = trim((string) $value);
        $s = preg_replace('/[^\d.,-]/', '', $s) ?? '0';

        if (str_contains($s, ',') && str_contains($s, '.')) {
            // 1,250,000.75  -> koma = pemisah ribuan
            $s = str_replace(',', '', $s);
        } elseif (substr_count($s, ',') === 1) {
            $dec = substr($s, (int) strpos($s, ',') + 1);
            $s   = strlen($dec) <= 2 ? str_replace(',', '.', $s) : str_replace(',', '', $s);
        } elseif (preg_match('/^-?\d{1,3}(\.\d{3})+$/', $s)) {
            // 1.250.000 -> titik = pemisah ribuan gaya Indonesia
            $s = str_replace('.', '', $s);
        } else {
            $s = str_replace(',', '', $s);
        }

        return is_numeric($s) ? round((float) $s, 2) : $default;
    }

    public static function int(mixed $value, int $default = 0): int
    {
        if ($value === null || $value === '') {
            return $default;
        }
        return (int) round(self::parse($value, (float) $default));
    }

    public static function num(mixed $value, float $default = 0.0): float
    {
        return self::parse($value, $default);
    }

    /** null-safe untuk kolom DATE: "" => null */
    public static function dateOrNull(mixed $value): ?string
    {
        $s = trim((string) ($value ?? ''));
        if ($s === '') {
            return null;
        }
        $d = \DateTimeImmutable::createFromFormat('!Y-m-d', substr($s, 0, 10));
        return $d ? $d->format('Y-m-d') : null;
    }

    /** Baris hasil query => tipe data bersih untuk JSON. */
    public static function hydrate(array $row, array $decimalCols = [], array $intCols = []): array
    {
        foreach ($decimalCols as $c) {
            if (array_key_exists($c, $row) && is_numeric($row[$c])) {
                $row[$c] = round((float) $row[$c], 2);
            } elseif (array_key_exists($c, $row)) {
                $row[$c] = 0.0;
            }
        }
        foreach ($intCols as $c) {
            if (array_key_exists($c, $row)) {
                $row[$c] = (int) $row[$c];
            }
        }
        return $row;
    }
}
