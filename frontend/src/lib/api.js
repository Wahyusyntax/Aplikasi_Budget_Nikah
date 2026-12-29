/**
 * Lapisan API: cookie sesi + token CSRF, tangani 401/419/422 secara konsisten.
 */

export class ApiError extends Error {
  constructor(message, status, payload) {
    super(message);
    this.status = status;
    this.payload = payload || {};
    this.fields = payload?.fields || null;
  }
}

const listeners = new Set();

export const api = {
  csrf: '',
  onUnauthorized: null,

  setCsrf(token) {
    if (token) this.csrf = token;
  },

  async request(method, path, body = null, retry = true) {
    const headers = { Accept: 'application/json' };
    if (body !== null && body !== undefined) headers['Content-Type'] = 'application/json';
    if (this.csrf) headers['X-CSRF-Token'] = this.csrf;

    const res = await fetch(path, {
      method,
      headers,
      credentials: 'same-origin',
      body: body !== null && body !== undefined ? JSON.stringify(body) : undefined,
      redirect: 'manual',
    });

    const ct = res.headers.get('content-type') || '';
    if (ct.includes('application/json')) {
      const data = await res.json().catch(() => ({}));
      if (data.csrf) this.setCsrf(data.csrf);

      if (!res.ok) {
        if (res.status === 419 && retry) {
          // token basi (mis. setelah login di tab lain) — ambil token baru lalu ulangi sekali
          const fresh = await this.request('GET', 'api/csrf', null, false);
          this.setCsrf(fresh.csrf);
          return this.request(method, path, body, false);
        }
        if (res.status === 401) {
          this.onUnauthorized?.();
        }
        throw new ApiError(data.error || `Permintaan gagal (${res.status})`, res.status, data);
      }
      return data;
    }

    if (!res.ok) {
      throw new ApiError(`Permintaan gagal (${res.status})`, res.status, {});
    }
    return res;
  },

  get(path) {
    return this.request('GET', path);
  },
  post(path, body = {}) {
    return this.request('POST', path, body);
  },
  put(path, body = {}) {
    return this.request('PUT', path, body);
  },
  del(path, body = {}) {
    return this.request('DELETE', path, body);
  },

  /** Unduh laporan XLSX tanpa meninggalkan halaman. */
  async download(path, filename) {
    const res = await this.request('GET', path);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || 'laporan.xlsx';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  },
};

/** Pemanggilan lintas komponen saat sesi habis. */
export function subscribe(fn) {
  listeners.add(fn);
  api.onUnauthorized = () => listeners.forEach((f) => f());
  return () => listeners.delete(fn);
}
