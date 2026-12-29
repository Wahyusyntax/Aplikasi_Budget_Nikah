<?php

declare(strict_types=1);

namespace BudgetNikah\Support;

final class Config
{
    /** @var array<string,mixed> */
    private static array $items = [];

    public static function load(array $items): void
    {
        self::$items = $items;
    }

    /** Dot-notation read: Config::get('db.host') */
    public static function get(string $key, mixed $default = null): mixed
    {
        $node = self::$items;
        foreach (explode('.', $key) as $part) {
            if (!is_array($node) || !array_key_exists($part, $node)) {
                return $default;
            }
            $node = $node[$part];
        }
        return $node;
    }

    public static function set(string $key, mixed $value): void
    {
        $ref = &self::$items;
        foreach (explode('.', $key) as $part) {
            if (!isset($ref[$part]) || !is_array($ref[$part])) {
                $ref[$part] = [];
            }
            $ref = &$ref[$part];
        }
        $ref = $value;
    }
}
