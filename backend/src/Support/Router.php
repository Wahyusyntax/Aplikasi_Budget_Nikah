<?php

declare(strict_types=1);

namespace BudgetNikah\Support;

final class Router
{
    /** @var array<int,array{method:string,regex:string,handler:array|string,params:string[],auth:bool,csrf:bool}> */
    private array $routes = [];

    public function get(string $p, callable $h, array $opt = []): void    { $this->add('GET', $p, $h, $opt); }
    public function post(string $p, callable $h, array $opt = []): void   { $this->add('POST', $p, $h, $opt); }
    public function put(string $p, callable $h, array $opt = []): void    { $this->add('PUT', $p, $h, $opt); }
    public function patch(string $p, callable $h, array $opt = []): void  { $this->add('PATCH', $p, $h, $opt); }
    public function delete(string $p, callable $h, array $opt = []): void { $this->add('DELETE', $p, $h, $opt); }

    /** Rute tanpa sesi login & tanpa cek CSRF (login, register, health). */
    public function open(string $method, string $p, callable $h): void
    {
        $this->add($method, $p, $h, ['auth' => false, 'csrf' => false]);
    }

    private function add(string $method, string $pattern, callable $handler, array $opt): void
    {
        $params = [];
        $regex  = preg_replace_callback('/\{(\w+)\}/', static function (array $m) use (&$params): string {
            $params[] = $m[1];
            return '([0-9]+)';
        }, $pattern);

        $this->routes[] = [
            'method'  => $method,
            'regex'   => '#^' . $regex . '$#',
            'handler' => $handler,
            'params'  => $params,
            'auth'    => $opt['auth'] ?? true,
            'csrf'    => $opt['csrf'] ?? true,
        ];
    }

    public function dispatch(): void
    {
        $method = Request::method();
        $path   = Request::path();

        if ($method === 'OPTIONS') {
            http_response_code(204);
            return;
        }

        $allowed = [];
        foreach ($this->routes as $route) {
            if (preg_match($route['regex'], $path, $m)) {
                if ($route['method'] !== $method) {
                    $allowed[] = $route['method'];
                    continue;
                }
                array_shift($m);
                $args = array_combine($route['params'], $m) ?: [];

                if ($route['csrf'] && Request::isWrite()) {
                    Csrf::guard();
                }
                if ($route['auth']) {
                    Auth::user();
                }

                $h = $route['handler'];
                if (is_array($h)) {
                    [$class, $fn] = $h;
                    $class::$fn($args);
                } else {
                    $h($args);
                }
                return;
            }
        }

        if ($allowed !== []) {
            header('Allow: ' . implode(', ', array_unique(array_merge($allowed, [$method]))));
            Response::error('Method ' . $method . ' tidak diizinkan untuk endpoint ini.', 405);
            return;
        }

        Response::error('Endpoint tidak ditemukan: ' . $path, 404);
    }

    /** Untuk dokumentasi: daftar endpoint. */
    public function list(): array
    {
        return array_map(static fn ($r) => $r['method'] . ' ' . preg_replace('#\(\[0-9\]\+\)#', '{id}', $r['regex']), $this->routes);
    }
}
