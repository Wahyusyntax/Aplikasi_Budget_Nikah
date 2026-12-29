#!/usr/bin/env node
/**
 * Smoke test API Budget Nikah (tanpa dependency).
 * Jalankan: node tests/api-smoke.test.mjs [http://127.0.0.1:8099] [email password]
 */

import { writeFile } from 'node:fs/promises';

const BASE = process.argv[2] || 'http://127.0.0.1:8099';
const [EMAIL, PASS] = process.argv.slice(3);
const demoEmail = EMAIL || 'demo@budgetnikah.test';
const demoPass = PASS || 'Demo1234';

let jar = new Map();
let csrf = '';
let pass = 0;
let fail = 0;
const failures = [];

function cookieHeader() {
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
}

async function api(method, path, body = null, opts = {}) {
  const headers = { Accept: 'application/json' };
  if (jar.size) headers.Cookie = cookieHeader();
  if (body !== null) headers['Content-Type'] = 'application/json';
  if (csrf && opts.csrf !== false) headers['X-CSRF-Token'] = csrf;
  if (opts.headers) Object.assign(headers, opts.headers);

  const res = await fetch(BASE + path, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined,
    redirect: 'manual',
  });

  for (const sc of res.headers.getSetCookie?.() || []) {
    const [pair] = sc.split(';');
    const idx = pair.indexOf('=');
    const name = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    if (val === '' || /expired/i.test(sc)) jar.delete(name);
    else jar.set(name, val);
  }

  const ct = res.headers.get('content-type') || '';
  let data = null;
  if (ct.includes('json')) data = await res.json().catch(() => null);
  else if (ct.includes('spreadsheet')) data = { __binary: await res.arrayBuffer() };
  else data = { __text: (await res.text()).slice(0, 400) };
  return { status: res.status, data, headers: res.headers };
}

function check(name, cond, detail = '') {
  if (cond) {
    pass++;
    console.log(`  ok   ${name}`);
  } else {
    fail++;
    failures.push(`${name} ${detail}`);
    console.log(`  FAIL ${name} ${detail}`);
  }
}

const money = (n) => Number(n).toLocaleString('id-ID');

console.log(`\n== Smoke test ${BASE} ==\n`);

// 1. health
let r = await api('GET', '/api/ping');
check('ping: server + database hidup', r.status === 200 && r.data.db === true, JSON.stringify(r.data));

// 2. belum login
r = await api('GET', '/api/me');
check('me: tanpa sesi => authed false', r.status === 200 && r.data.authed === false);

r = await api('GET', '/api/events');
check('events: tanpa sesi => 401', r.status === 401);

r = await api('POST', '/api/items', { name: 'hack', qty: 1, unit_price: 1 });
check('tulis tanpa login ditolak', r.status === 401 || r.status === 419, `status ${r.status}`);

// 3. login salah
r = await api('POST', '/api/auth/login', { email: demoEmail, password: 'salah123' });
check('login password salah => 401', r.status === 401);

// 4. login demo
r = await api('POST', '/api/auth/login', { email: demoEmail, password: demoPass });
csrf = r.data?.csrf || '';
check('login demo berhasil', r.status === 200 && r.data.authed !== false && !!csrf, JSON.stringify(r.data).slice(0, 160));

r = await api('GET', '/api/me');
check('me: sesi aktif', r.status === 200 && r.data.authed === true && r.data.user.email === demoEmail);

// 5. daftar data
r = await api('GET', '/api/events');
const events = r.data?.events || [];
check('events: ada data demo', events.length > 0, `jumlah ${events.length}`);
check('events: tiap acara punya ringkasan angka', events.every((e) => typeof e.itemized === 'number'));

// 5b. buat acara SMOKE sendiri agar test bisa dijalankan berulang (idempoten)
const resepsionis = new Date(Date.now() + 200 * 86_400_000).toLocaleDateString('sv-SE');
r = await api('POST', '/api/events', {
  title: 'SMOKE Tes Anggaran',
  bride_name: 'Rani Amelia',
  groom_name: 'Dimas Prakoso',
  akad_date: resepsionis,
  reception_date: resepsionis,
  venue: 'Gedung Serbaguna Nusantara',
  city: 'Bandung',
  guest_target: 400,
  total_budget: 120000000,
  use_template: true,
});
check('buat acara dari template', r.status === 201 && r.data.id > 0, JSON.stringify(r.data).slice(0, 140));
const ev = { id: r.data.id, title: 'SMOKE Tes Anggaran' };

r = await api('GET', `/api/events/${ev.id}/summary`);
const s = r.data?.summary;
check('summary: 400 tamu', s?.event.guest_target === 400);
check('summary: pagu 120 juta', s?.totals.total_budget === 120000000, `dapat ${money(s?.totals.total_budget)}`);
check('summary: 11 kategori', s?.categories.length === 11, `dapat ${s?.categories.length}`);
check('summary: rincian item > 0', s?.totals.itemized > 0, `dapat ${money(s?.totals.itemized)}`);
check('summary: item pax sesuai target tamu', s?.items.filter((i) => i.unit === 'pax').every((i) => i.qty === 400));
check('summary: acara baru belum ada pembayaran', s?.totals.paid === 0 && s?.totals.paid_percent === 0);
check('summary: konsistensi item = jumlah kategori',
  Math.abs(s.totals.itemized - s.categories.reduce((a, c) => a + c.itemized, 0)) < 1,
  `${money(s.totals.itemized)} vs ${money(s.categories.reduce((a, c) => a + c.itemized, 0))}`);
check('summary: paid <= itemized', s.totals.paid <= s.totals.itemized + 0.01);
check('summary: countdown negatif/sudah lewat atau positif', Number.isInteger(s.totals.days_left));
check('summary: checklist terisi', s.checklist.length >= 18, `dapat ${s.checklist.length}`);
check('summary: progress konsisten', s.progress.task_done === s.checklist.filter((t) => t.done === 1).length);
check('summary: 3 penanggung biaya', s.funders.length === 3);
check('summary: total persentase beban 100%', Math.abs(s.funder_share_total - 100) < 0.05, `${s.funder_share_total}%`);
check('summary: funder allocation proporsional',
  Math.abs(s.funders.reduce((a, f) => a + f.allocation, 0) - s.totals.itemized) < 5,
  `${money(s.funders.reduce((a, f) => a + f.allocation, 0))} vs ${money(s.totals.itemized)}`);
check('summary: pagu kategori menyerap 100% budget', Math.abs(s.totals.planned - 120000000) < 5, `dapat ${money(s.totals.planned)}`);
check('insights: ada catatan otomatis', Array.isArray(r.data.insights) && r.data.insights.length > 0);

// 6. CSRF
r = await api('POST', '/api/categories', { name: 'Tes CSRF', planned_amount: 1000 }, { csrf: false, headers: { 'X-CSRF-Token': '' } });
check('tulis tanpa token CSRF => 419', r.status === 419, `status ${r.status} ${JSON.stringify(r.data).slice(0, 80)}`);

// 7. CRUD kategori
r = await api('POST', '/api/categories', { event_id: ev.id, name: 'Seserahan Tambahan', color: '#ff5733', planned_amount: 2500000, sort_order: 50 });
check('buat kategori', r.status === 201 && r.data.id > 0, JSON.stringify(r.data).slice(0, 120));
const catId = r.data.id;

r = await api('POST', '/api/categories', { event_id: ev.id, name: 'Seserahan Tambahan', planned_amount: 1 });
check('kategori duplikat ditolak', r.status === 409);

r = await api('POST', '/api/categories', { event_id: ev.id, name: '', planned_amount: 'abc' });
check('validasi kategori (nama kosong, nominal huruf)', r.status === 422 && r.data.fields, JSON.stringify(r.data.fields));

r = await api('PUT', `/api/categories/${catId}`, { event_id: ev.id, name: 'Seserahan Revisi', planned_amount: 3000000, color: '#123456' });
check('ubah kategori', r.status === 200 && r.data.summary.categories.some((c) => c.name === 'Seserahan Revisi'));

r = await api('PUT', `/api/categories/${catId}`, { event_id: ev.id, name: 'X', color: 'red' });
check('warna non-hex ditolak', r.status === 422);

// 8. CRUD item + hitungan
r = await api('POST', '/api/items', {
  event_id: ev.id, category_id: catId, name: 'Hantaran logam mulia', vendor: 'Antam',
  unit: 'gram', qty: 10, unit_price: '1.350.000', is_required: 1, status: 'rencana', due_date: '2026-06-20',
});
check('buat item (harga format ribuan titik)', r.status === 201 && r.data.id > 0);
const itemId = r.data.id;
const made = r.data.summary.items.find((i) => i.id === itemId);
check('item: total = qty x harga', made.total === 13500000, `dapat ${money(made.total)}`);
check('kategori baru menyerap total item',
  r.data.summary.categories.find((c) => c.id === catId).itemized === 13500000,
  `dapat ${money(r.data.summary.categories.find((c) => c.id === catId).itemized)}`);

r = await api('PUT', `/api/items/${itemId}`, { event_id: ev.id, qty: 12, unit_price: 1350000, name: 'Hantaran logam mulia' });
check('ubah qty => total ikut berubah', r.data.summary.items.find((i) => i.id === itemId).total === 16200000,
  `dapat ${money(r.data.summary.items.find((i) => i.id === itemId)?.total)}`);

r = await api('POST', `/api/items/${itemId}/auto-pay`, { event_id: ev.id, mode: 'dp', percent: 50, paid_at: '2026-05-02' });
check('auto-pay DP 50%', r.status === 201 && r.data.amount === 8100000, `dapat ${money(r.data.amount)}`);
const it = r.data.summary.items.find((i) => i.id === itemId);
check('item tercatat lunas sebagian', it.paid === 8100000 && it.remaining === 8100000 && it.percent_paid === 50);

r = await api('POST', `/api/items/${itemId}/clone`, { event_id: ev.id });
check('duplikasi item', r.status === 201);
const cloneId = r.data.id;
check('item hasil kopian punya total sama',
  r.data.summary.items.find((i) => i.id === cloneId)?.total === 16200000);

r = await api('DELETE', `/api/items/${cloneId}`, { event_id: ev.id });
check('hapus item', r.status === 200 && !r.data.summary.items.some((i) => i.id === cloneId));

r = await api('POST', '/api/items', { event_id: ev.id, name: 'X', qty: -5, unit_price: 1000 });
check('qty negatif ditolak', r.status === 422);

r = await api('POST', '/api/items', { event_id: ev.id, name: 'Salah kategori', qty: 1, unit_price: 1, category_id: 999999 });
check('category_id milik event lain ditolak', r.status === 404 || r.status === 422, `status ${r.status}`);

// 9. sync pagu
r = await api('POST', `/api/categories/${catId}/sync-pagu`, { event_id: ev.id });
check('sync pagu kategori = total item', r.data.planned_amount === 16200000, `dapat ${money(r.data.planned_amount)}`);

// 10. pembayaran manual
r = await api('POST', '/api/payments', {
  event_id: ev.id, item_id: itemId, label: 'Pelunasan logam mulia', amount: 8100000,
  paid_at: '2026-05-20', method: 'transfer', payer: 'Keluarga Calon Suami',
});
check('buat pembayaran manual', r.status === 201);
const payId = r.data.id;
const afterPay = r.data.summary.items.find((i) => i.id === itemId);
check('item otomatis berubah status lunas', afterPay.status === 'lunas' && afterPay.remaining === 0,
  JSON.stringify({ st: afterPay.status, rem: afterPay.remaining }));
check('paid per item terakumulasi', afterPay.paid === 16200000);

r = await api('PUT', `/api/payments/${payId}`, { event_id: ev.id, label: 'Pelunasan LM (revisi)', amount: 1000000, paid_at: '2026-05-21', item_id: itemId });
check('ubah pembayaran', r.status === 200);
const mid = r.data.summary.items.find((i) => i.id === itemId);
check('total pembayaran mengikuti revisi', mid.paid === 9100000, `dapat ${money(mid.paid)}`);
check('total bayar keseluruhan naik', r.data.summary.totals.paid > 0);
const paidAfterUpdate = r.data.summary.totals.paid;

r = await api('POST', '/api/payments', { event_id: ev.id, label: 'Nominal nol', amount: 0, paid_at: '2026-05-21' });
check('pembayaran 0 ditolak', r.status === 422);

r = await api('POST', '/api/payments', { event_id: ev.id, label: 'Tanggal salah', amount: 1000, paid_at: '21-05-2026' });
check('format tanggal salah ditolak', r.status === 422);

r = await api('DELETE', `/api/payments/${payId}`, { event_id: ev.id });
check('hapus pembayaran', r.status === 200);
check('total bayar turun setelah hapus',
  !r.data.summary.payments.some((p) => p.id === payId) && r.data.summary.totals.paid === paidAfterUpdate - 1000000,
  `paid ${money(r.data.summary.totals.paid)} vs ${money(paidAfterUpdate - 1000000)}`);

// 11. funders
r = await api('POST', '/api/funders', { event_id: ev.id, name: 'Koperasi Kantor', relation: 'sponsor', share_percent: 5, paid_amount: 500000 });
check('buat penanggung biaya', r.status === 201);
const funderId = r.data.id;
r = await api('POST', '/api/funders', { event_id: ev.id, name: 'Salah', relation: 'misterius', share_percent: 120 });
check('relasi & persentase tak valid ditolak', r.status === 422);
r = await api('PUT', `/api/funders/${funderId}`, { event_id: ev.id, name: 'Koperasi Kantor', relation: 'sponsor', share_percent: 8, paid_amount: 700000 });
check('ubah penanggung biaya', r.status === 200 && r.data.summary.funders.some((f) => f.share_percent === 8));
r = await api('POST', '/api/funders/normalize', { event_id: ev.id });
check('normalisasi persen = 100%', Math.abs(r.data.summary.funder_share_total - 100) < 0.05, `${r.data.summary.funder_share_total}%`);
r = await api('DELETE', `/api/funders/${funderId}`, { event_id: ev.id });
check('hapus penanggung biaya', r.status === 200);

// 12. checklist
r = await api('POST', '/api/checklist', { event_id: ev.id, title: 'Ambil surat pengantar RT', category: 'Legal', due_date: '2026-04-10' });
check('buat tugas', r.status === 201);
const taskId = r.data.id;
r = await api('POST', `/api/checklist/${taskId}/toggle`, { event_id: ev.id });
check('toggle selesai', r.data.done === 1 && r.data.summary.checklist.find((t) => t.id === taskId).done_at !== null);
r = await api('POST', `/api/checklist/${taskId}/toggle`, { event_id: ev.id });
check('toggle batal', r.data.done === 0 && r.data.summary.progress.task_done === r.data.summary.checklist.filter((t) => t.done === 1).length);
r = await api('DELETE', `/api/checklist/${taskId}`, { event_id: ev.id });
check('hapus tugas', r.status === 200);

// 13. event update & skalasi pax
r = await api('PUT', `/api/events/${ev.id}`, { title: ev.title, guest_target: 600, total_budget: 150000000, bride_name: 'Rani Amelia', reception_date: resepsionis });
check('ubah event', r.status === 200 && r.data.summary.event.guest_target === 600);
const paxItem = r.data.summary.items.find((i) => i.unit === 'pax');
check('item pax ikut terskalasi 400->600 tamu', paxItem && paxItem.qty === 600, `dapat ${paxItem?.qty}`);
r = await api('PUT', `/api/events/${ev.id}`, { title: ev.title, guest_target: 400, total_budget: 120000000, bride_name: 'Rani Amelia', reception_date: resepsionis });
check('kembalikan acara ke 400 tamu / 120 jt', r.status === 200 && r.data.summary.items.find((i) => i.unit === 'pax')?.qty === 400);

r = await api('PUT', `/api/events/${ev.id}`, { title: '' });
check('judul kosong ditolak', r.status === 422);

// 14. export XLSX
r = await api('GET', `/api/events/${ev.id}/export`);
const buf = r.data?.__binary;
console.log('   debug export:', r.status, JSON.stringify(r.data?.__text || r.data?.error || ('bin ' + buf?.byteLength)));
check('export xlsx mengembalikan berkas', !!buf && buf.byteLength > 2000, `ukuran ${buf?.byteLength}`);
const bytes = new Uint8Array(buf || new ArrayBuffer(0));
const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b;
check('berkas xlsx adalah ZIP valid (PK..)', isZip);
const text = new TextDecoder('latin1').decode(bytes);
// isi xlsx ter-kompres, jadi cukup periksa struktur zip: 5 sheet + workbook + styles
const localHeaders = (text.match(/PK\x03\x04/g) || []).length;
check('xlsx punya minimal 8 entri zip (5 sheet + workbook + styles + rels)', localHeaders >= 8, `entri ${localHeaders}`);
if (buf) {
  await writeFile('/tmp/laporan-smoke.xlsx', Buffer.from(buf));
}

// 14b. duplikasi acara (salinan tanpa riwayat pembayaran)
r = await api('POST', `/api/events/${ev.id}/duplicate`, { title: 'SMOKE Salinan' });
check('duplikat acara', r.status === 201 && r.data.id > 0 && r.data.id !== ev.id, JSON.stringify(r.data).slice(0, 100));
const copyId = r.data?.id;
check('salinan punya kategori & item', r.data?.summary?.categories?.length >= 11 && r.data.summary.items.length > 0);
check('salinan tanpa riwayat pembayaran', r.data?.summary?.totals?.paid === 0, `dapat ${money(r.data?.summary?.totals?.paid)}`);
check('salinan reset checklist', r.data?.summary?.progress?.task_done === 0);

// 14c. template checklist
r = await api('POST', '/api/checklist/from-template', { event_id: copyId });
check('from-template menambahkan tugas', r.status === 200 && r.data.summary.checklist.length >= 19, `dapat ${r.data?.summary?.checklist?.length}`);

// 15. register + isolasi data
jar = new Map();
csrf = '';
r = await api('POST', '/api/auth/register', { name: 'Coba Isolasi', email: `isolasi${Date.now()}@test.id`, password: 'Rahasia123', password_confirmation: 'Rahasia123' });
check('registrasi akun baru', r.status === 201 && r.data.csrf, JSON.stringify(r.data).slice(0, 120));
csrf = r.data.csrf;
r = await api('GET', '/api/events');
const myEvents = r.data.events || [];
check('akun baru dapat event template', myEvents.length === 1 && myEvents[0].item_count > 0);
r = await api('GET', `/api/events/${ev.id}/summary`);
check('AKSES ACARA USER LAIN DITOLAK (404)', r.status === 404, `status ${r.status}`);
r = await api('DELETE', `/api/events/${ev.id}`, { event_id: ev.id });
check('HAPUS ACARA USER LAIN DITOLAK', r.status === 404, `status ${r.status}`);
r = await api('POST', `/api/items/${itemId}/clone`, { event_id: ev.id });
check('CLONE ITEM USER LAIN DITOLAK', r.status === 404 || r.status === 422, `status ${r.status}`);

r = await api('POST', '/api/auth/register', { name: 'Duplikat', email: 'demo@budgetnikah.test', password: 'Rahasia123', password_confirmation: 'Rahasia123' });
check('email ganda ditolak', r.status === 409 || r.status === 422, `status ${r.status}`);

r = await api('POST', '/api/auth/register', { name: 'Lemah', email: `lemah${Date.now()}@test.id`, password: 'abc', password_confirmation: 'abc' });
check('password lemah ditolak', r.status === 422 && r.data.fields.password);

r = await api('POST', '/api/auth/logout', {});
check('logout', r.status === 200);
r = await api('GET', '/api/events');
check('setelah logout => 401', r.status === 401);

// 16. endpoint tak dikenal / method salah
r = await api('GET', '/api/tidak-ada');
check('endpoint asing => 404 JSON', r.status === 404 && r.data.ok === false);
r = await api('DELETE', '/api/me');
check('method salah => 405', r.status === 405, `status ${r.status}`);

// 17. header keamanan
r = await api('GET', '/api/ping');
check('header CSP ada', !!r.headers.get('content-security-policy'));
check('header X-Frame-Options DENY', r.headers.get('x-frame-options') === 'DENY');
check('header nosniff', r.headers.get('x-content-type-options') === 'nosniff');

// 18. bereskan acara SMOKE agar test bisa dijalankan lagi
jar = new Map();
csrf = '';
r = await api('POST', '/api/auth/login', { email: demoEmail, password: demoPass });
csrf = r.data?.csrf || '';
check('login ulang untuk bersih-bersih', r.status === 200 && !!csrf);
r = await api('DELETE', `/api/events/${copyId}`, {});
check('hapus salinan acara', r.status === 200);
r = await api('DELETE', `/api/events/${ev.id}`, {});
check('hapus acara smoke (cascade kategori/item/bayar/checklist)', r.status === 200);
r = await api('GET', `/api/events/${ev.id}/summary`);
check('acara terhapus tidak bisa dibuka lagi', r.status === 404, `status ${r.status}`);
r = await api('GET', '/api/events');
const leftovers = (r.data?.events || []).filter((e) => e.title === ev.title);
check('daftar acara bersih dari sisa test', leftovers.length === 0, `sisa ${leftovers.length}`);
await api('POST', '/api/auth/logout', {});

console.log(`\n== Hasil: ${pass} lulus, ${fail} gagal ==`);
if (fail) {
  console.log('Gagal pada:');
  failures.forEach((f) => console.log('  - ' + f));
  process.exit(1);
}
console.log('Semua pemeriksaan API lulus.\n');
