<?php

declare(strict_types=1);

namespace BudgetNikah\Support;

final class Validator
{
    /** @var array<string,string> */
    private array $errors = [];

    /**
     * @param array<string,mixed>     $data
     * @param array<string,string>    $rules  'field' => 'required|str|max:120|in:a,b|money|date|bool|int'
     */
    public static function make(array $data, array $rules): array
    {
        $v = new self();
        foreach ($rules as $field => $ruleString) {
            $value = $data[$field] ?? null;
            foreach (explode('|', $ruleString) as $rule) {
                [$name, $arg] = array_pad(explode(':', $rule, 2), 2, null);
                $v->apply($name, $field, $value, $arg, $data);
                if (isset($v->errors[$field]) && in_array($name, ['required'], true)) {
                    break;
                }
            }
        }
        return $v->errors;
    }

    private function add(string $field, string $msg): void
    {
        $this->errors[$field] ??= $msg;
    }

    private function apply(string $rule, string $field, mixed $value, ?string $arg, array $data): void
    {
        $blank = $value === null || (is_string($value) && trim($value) === '');

        switch ($rule) {
            case 'required':
                if ($blank) {
                    $this->add($field, 'Kolom "' . $field . '" wajib diisi.');
                }
                break;

            case 'optional':
                break;

            case 'str':
                if (!$blank && !is_scalar($value)) {
                    $this->add($field, 'Format tidak valid.');
                }
                break;

            case 'max':
                if (!$blank && mb_strlen(trim((string) $value)) > (int) $arg) {
                    $this->add($field, 'Maksimal ' . $arg . ' karakter.');
                }
                break;

            case 'min':
                if (!$blank && mb_strlen(trim((string) $value)) < (int) $arg) {
                    $this->add($field, 'Minimal ' . $arg . ' karakter.');
                }
                break;

            case 'int':
                if (!$blank && !preg_match('/^-?\d+$/', (string) $value)) {
                    $this->add($field, 'Harus bilangan bulat.');
                }
                break;

            case 'money':
                if (!$blank) {
                    $raw = (string) $value;
                    if (preg_match('/[a-zA-Z]/', $raw) || Money::parse($raw, -1) < 0) {
                        $this->add($field, 'Nominal harus angka dan tidak boleh negatif.');
                    }
                }
                break;

            case 'percent':
                if (!$blank) {
                    $n = (float) str_replace(',', '.', (string) $value);
                    if (!is_numeric($value) || $n < 0 || $n > 100) {
                        $this->add($field, 'Persentase harus antara 0 sampai 100.');
                    }
                }
                break;

            case 'date':
                if (!$blank) {
                    $dt = \DateTimeImmutable::createFromFormat('!Y-m-d', substr((string) $value, 0, 10));
                    if (!$dt || $dt->format('Y-m-d') !== substr((string) $value, 0, 10)) {
                        $this->add($field, 'Tanggal harus berformat YYYY-MM-DD.');
                    }
                }
                break;

            case 'email':
                if (!$blank && !filter_var((string) $value, FILTER_VALIDATE_EMAIL)) {
                    $this->add($field, 'Email tidak valid.');
                }
                break;

            case 'in':
                if (!$blank && !in_array((string) $value, explode(',', (string) $arg), true)) {
                    $this->add($field, 'Nilai harus salah satu dari: ' . $arg . '.');
                }
                break;

            case 'color':
                if (!$blank && !preg_match('/^#([0-9A-Fa-f]{6})$/', (string) $value)) {
                    $this->add($field, 'Warna harus hex, contoh: #6366f1.');
                }
                break;

            case 'password':
                if (!$blank) {
                    $len = Config::get('security.min_password_len', 8);
                    if (mb_strlen((string) $value) < (int) $len) {
                        $this->add($field, 'Kata sandi minimal ' . $len . ' karakter.');
                    }
                    if (!preg_match('/[A-Za-z]/', (string) $value) || !preg_match('/\d/', (string) $value)) {
                        $this->add($field, 'Kata sandi harus memuat huruf dan angka.');
                    }
                }
                break;

            case 'same':
                if (($data[$field] ?? null) !== ($data[(string) $arg] ?? null)) {
                    $this->add($field, 'Nilai tidak sama dengan ' . $arg . '.');
                }
                break;
        }
    }
}
