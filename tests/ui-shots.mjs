async (page) => {
  const base = 'http://127.0.0.1:8099/?shot=3#/';
  const dir = '/Users/wahyubagas/Documents/Qoder/2026-12-29/8b434db4/budget-nikah/screenshots/';
  const routes = ['dashboard', 'anggaran', 'pembayaran', 'tanggungan', 'checklist', 'laporan', 'pengaturan'];
  const errors = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 300));
  });
  page.on('pageerror', (e) => errors.push('pageerror: ' + String(e).slice(0, 300)));

  const out = {};
  for (const r of routes) {
    await page.goto(base + r, { waitUntil: 'load' });
    await page.waitForSelector('.page', { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(900);
    await page.screenshot({ path: dir + 'bn-' + r + '.png', fullPage: true });
    out[r] = await page.evaluate(() => ({
      h1: document.querySelector('.topbar h1')?.textContent || null,
      cards: document.querySelectorAll('.card').length,
      rows: document.querySelectorAll('table.data tbody tr').length,
      crash: document.body.innerText.includes('Halaman gagal ditampilkan'),
      empty: document.querySelectorAll('.empty').length,
    }));
  }
  return { out, errors };
}
