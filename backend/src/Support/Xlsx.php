<?php

declare(strict_types=1);

namespace BudgetNikah\Support;

/**
 * Penulis berkas .xlsx minimal tanpa dependency (butuh ekstensi zip).
 * Cukup untuk ekspor laporan: beberapa sheet, header, format rupiah, persen, tanggal.
 */
final class Xlsx
{
    public const S_TEXT   = 0;
    public const S_HEADER = 1;
    public const S_MONEY  = 2;
    public const S_PCT    = 3;
    public const S_DATE   = 4;
    public const S_BOLD   = 5;
    public const S_TOTAL  = 6;
    public const S_TITLE  = 7;

    /** @var array<int,array{name:string,rows:array,widths:array<int,int>}> */
    private array $sheets = [];

    public function sheet(string $name, array $rows, array $widths = []): void
    {
        $this->sheets[] = ['name' => $name, 'rows' => $rows, 'widths' => $widths];
    }

    public function save(string $path): bool
    {
        return $this->write($path) !== false;
    }

    /** Simpan ke file sementara dan kembalikan path-nya. */
    public function tempFile(string $prefix = 'laporan'): string
    {
        $path = sys_get_temp_dir() . '/' . $prefix . '-' . bin2hex(random_bytes(6)) . '.xlsx';
        $this->write($path);
        return $path;
    }

    public function write(string $path): string|false
    {
        $zip = new \ZipArchive();
        if ($zip->open($path, \ZipArchive::CREATE | \ZipArchive::OVERWRITE) !== true) {
            return false;
        }

        $count = max(1, count($this->sheets));
        $sheetFiles = '';
        $sheetRels  = '';
        for ($i = 1; $i <= $count; $i++) {
            $sheetFiles .= sprintf('<sheet name="%s" sheetId="%d" r:id="rId%d"/>', $this->esc($this->sheets[$i - 1]['name'] ?? 'Sheet' . $i), $i, $i);
            $sheetRels .= sprintf('<Relationship Id="rId%d" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet%d.xml"/>', $i, $i);
        }

        $zip->addFromString('[Content_Types].xml',
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            . '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            . '<Default Extension="xml" ContentType="application/xml"/>'
            . '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
            . '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
            . preg_replace('/(sheet\d+)/', '<Override PartName="/xl/worksheets/$1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>',
                implode('', array_map(static fn ($i) => 'sheet' . $i, range(1, $count))))
            . '</Types>');

        $zip->addFromString('_rels/.rels',
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            . '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
            . '</Relationships>');

        $zip->addFromString('xl/workbook.xml',
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
            . 'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'
            . $sheetFiles . '</sheets></workbook>');

        $zip->addFromString('xl/_rels/workbook.xml.rels',
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            . $sheetRels
            . sprintf('<Relationship Id="rId%d" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>', $count + 1)
            . '</Relationships>');

        $zip->addFromString('xl/styles.xml', $this->stylesXml());

        foreach ($this->sheets as $idx => $sheet) {
            $zip->addFromString('xl/worksheets/sheet' . ($idx + 1) . '.xml', $this->sheetXml($sheet['rows'], $sheet['widths']));
        }

        $zip->close();
        return $path;
    }

    private function sheetXml(array $rows, array $widths): string
    {
        $cols = '';
        if ($widths !== []) {
            $cols = '<cols>';
            foreach ($widths as $i => $w) {
                $n = $i + 1;
                $cols .= sprintf('<col min="%d" max="%d" width="%d" customWidth="1"/>', $n, $n, (int) $w);
            }
            $cols .= '</cols>';
        }

        $body = '';
        foreach ($rows as $r => $row) {
            $rowNum = $r + 1;
            $cells  = '';
            foreach (array_values($row) as $c => $cell) {
                $ref  = self::colName($c) . $rowNum;
                [$val, $style] = is_array($cell) ? [$cell['v'] ?? '', $cell['s'] ?? self::S_TEXT] : [$cell, self::S_TEXT];

                $attrs = 'r="' . $ref . '"';
                if ($style > 0) {
                    $attrs .= ' s="' . $style . '"';
                }

                if (is_int($val) || is_float($val)) {
                    $cells .= '<c ' . $attrs . '><v>' . rtrim(rtrim(sprintf('%.4F', $val), '0'), '.') . '</v></c>';
                } elseif ($val === null || $val === '') {
                    $cells .= '<c ' . $attrs . '/>';
                } else {
                    $cells .= '<c ' . $attrs . ' t="inlineStr"><is><t xml:space="preserve">' . $this->esc((string) $val) . '</t></is></c>';
                }
            }
            $body .= '<row r="' . $rowNum . '">' . $cells . '</row>';
        }

        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            . $cols . '<sheetData>' . $body . '</sheetData></worksheet>';
    }

    private function stylesXml(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            . '<numFmts count="3">'
            . '<numFmt numFmtId="164" formatCode="&quot;Rp&quot; #,##0"/>'
            . '<numFmt numFmtId="165" formatCode="0.0&quot;%&quot;"/>'
            . '<numFmt numFmtId="166" formatCode="yyyy\\-mm\\-dd"/>'
            . '</numFmts>'
            . '<fonts count="4">'
            . '<font><sz val="11"/><name val="Calibri"/></font>'
            . '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>'
            . '<font><b/><sz val="11"/><name val="Calibri"/></font>'
            . '<font><b/><sz val="14"/><color rgb="FF6366F1"/><name val="Calibri"/></font>'
            . '</fonts>'
            . '<fills count="3">'
            . '<fill><patternFill patternType="none"/></fill>'
            . '<fill><patternFill patternType="gray125"/></fill>'
            . '<fill><patternFill patternType="solid"><fgColor rgb="FF6366F1"/><bgColor indexed="64"/></patternFill></fill>'
            . '</fills>'
            . '<borders count="2">'
            . '<border><left/><right/><top/><bottom/><diagonal/></border>'
            . '<border><left/><right/><top style="thin"><color rgb="FF9CA3AF"/></top><bottom style="thin"><color rgb="FF9CA3AF"/></bottom><diagonal/></border>'
            . '</borders>'
            . '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
            . '<cellXfs count="8">'
            . '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'                                                        // 1 header
            . '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1"><alignment vertical="center"/></xf>'
            . '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>'                              // 2 rupiah
            . '<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>'                              // 3 persen
            . '<xf numFmtId="166" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>'                              // 4 tanggal
            . '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>'                                        // 5 bold
            . '<xf numFmtId="164" fontId="2" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1"/>' // 6 total
            . '<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/>'                                        // 7 judul
            . '</cellXfs>'
            . '</styleSheet>';
    }

    /** Indeks kolom 0-based => huruf A, B, ... AA. */
    public static function colName(int $index): string
    {
        $name = '';
        $i    = $index + 1;
        while ($i > 0) {
            $mod  = ($i - 1) % 26;
            $name = chr(65 + $mod) . $name;
            $i    = intdiv($i - 1, 26);
        }
        return $name;
    }

    private function esc(string $value): string
    {
        $value = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F]/u', '', $value) ?? '';
        return htmlspecialchars($value, ENT_QUOTES | ENT_XML1, 'UTF-8');
    }
}
