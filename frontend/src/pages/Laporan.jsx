import { useMemo, useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { api } from '../lib/api.js';
import { Badge, Card, Empty, Icon, Progress, Stat } from '../components/ui.jsx';
import { BudgetBars, Donut, Trend } from '../components/charts.jsx';
import { angka, metodeLabel, persen, rupiah, shortMoney, statusLabel, tanggal } from '../lib/format.js';

export default function Laporan() {
  const { summary, eventId, insights, toast } = useApp();
  const [downloading, setDownloading] = useState(false);
  const [top, setTop] = useState(10);

  const t = summary?.totals;
  const ev = summary?.event;
  const cats = summary?.categories || [];
  const items = summary?.items || [];
  const pays = summary?.payments || [];
  const funders = summary?.funders || [];

  const byValue = useMemo(() => [...items].sort((a, b) => b.total - a.total), [items]);
  const unpaid = useMemo(() => byValue.filter((i) => i.remaining > 0).sort((a, b) => b.remaining - a.remaining), [byValue]);

  const byMethod = useMemo(() => {
    const m = {};
    pays.forEach((p) => {
      m[p.method] = (m[p.method] || 0) + p.amount;
    });
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  }, [pays]);

  const methodColors = { transfer: '#6d5efc', tunai: '#0f9d58', kartu_debit: '#2f80ed', ewallet: '#f5a623', kredit: '#e8508c' };

  async function unduh() {
    setDownloading(true);
    try {
      await api.download(`api/events/${eventId}/export`, `laporan-anggaran-${eventId}.xlsx`);
      toast('Laporan Excel berhasil diunduh.', 'success');
    } catch (e) {
      toast(e.message || 'Gagal mengunduh laporan.', 'error');
    } finally {
      setDownloading(false);
    }
  }

  if (!summary) return null;

  return (
    <div className="stack">
      <Card className="no-print">
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 17, marginBottom: 3 }}>Cetak & ekspor</h3>
            <p className="hint" style={{ lineHeight: 1.5 }}>
              Berkas Excel berisi 5 sheet: Ringkasan, Kategori, Item Anggaran, Pembayaran, dan Beban &amp; Checklist — siap dibuka di Excel, Google Sheets, atau LibreOffice.
            </p>
          </div>
          <div className="row tight">
            <button type="button" className="btn" onClick={() => window.print()}>
              <Icon name="eye" size={16} /> Versi cetak
            </button>
            <button type="button" className="btn btn-primary" onClick={unduh} disabled={downloading}>
              <Icon name={downloading ? 'spark' : 'download'} size={16} /> {downloading ? 'Menyiapkan…' : 'Unduh Excel (.xlsx)'}
            </button>
          </div>
        </div>
      </Card>

      {/* ---------- Lembar laporan (ramah cetak) ---------- */}
      <div className="report-sheet">
        <header className="report-head">
          <div>
            <div className="eyebrow">Rencana anggaran pernikahan</div>
            <h2>{ev?.title || 'Tanpa judul'}</h2>
            <p className="hint" style={{ marginTop: 4 }}>
              {ev?.bride_name || ev?.groom_name ? `${[ev.bride_name, ev.groom_name].filter(Boolean).join(' & ')} · ` : ''}
              {ev?.reception_date ? tanggal(ev.reception_date) : 'tanggal belum diisi'}
              {ev?.venue ? ` · ${ev.venue}` : ''}
              {ev?.city ? `, ${ev.city}` : ''}
            </p>
          </div>
          <div className="report-stamp">
            <span className="muted">Dicetak</span>
            <strong>{tanggal(new Date().toISOString().slice(0, 10))}</strong>
          </div>
        </header>

        <div className="grid grid-stats">
          <Stat label="Pagu total" value={shortMoney(t.total_budget)} foot={persen(t.used_percent, 1) + ' terpakai'} tone="var(--primary)" />
          <Stat label="Total rincian" value={shortMoney(t.itemized)} foot={`${angka(t.item_count)} item`} tone={t.budget_gap < 0 ? 'var(--red)' : 'var(--green)'} trend={t.budget_gap < 0 ? 'down' : 'up'} />
          <Stat label="Sudah dibayar" value={shortMoney(t.paid)} foot={`${persen(t.paid_percent, 1)} tuntas`} tone="var(--rose)" />
          <Stat label="Sisa bayar" value={shortMoney(t.remaining)} foot={`${angka(t.unpaid_items)} item nihil pembayaran`} tone="var(--amber)" />
        </div>

        <div className="grid grid-2">
          <Card title="Perbandingan per kategori" hint="bar = rincian, garis = pagu">
            <BudgetBars rows={cats} />
          </Card>
          <Card title="Bobot pengeluaran">
            <Donut
              data={cats.map((c) => ({ label: c.name, value: c.itemized, color: c.color }))}
              centerTop={shortMoney(t.itemized)}
              centerBottom="total rincian"
            />
          </Card>
        </div>

        <Card title="Rekap kategori">
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Kategori</th>
                  <th className="num">Pagu</th>
                  <th className="num">Rincian</th>
                  <th className="num">Terbayar</th>
                  <th className="num">Selisih</th>
                  <th className="num">Pakai pagu</th>
                </tr>
              </thead>
              <tbody>
                {cats.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <span className="dot" style={{ background: c.color, display: 'inline-block', marginRight: 8 }} />
                      {c.name}
                      <span className="muted" style={{ marginLeft: 6, fontSize: 12 }}>({angka(c.item_count)})</span>
                    </td>
                    <td className="num">{rupiah(c.planned_amount)}</td>
                    <td className="num">{rupiah(c.itemized)}</td>
                    <td className="num">{rupiah(c.paid)}</td>
                    <td className={`num ${c.variance < 0 ? 'danger-text' : 'ok-text'}`}>{c.variance < 0 ? '-' : ''}{rupiah(Math.abs(c.variance))}</td>
                    <td className="num">
                      <Badge tone={c.used_percent > 100 ? 'red' : c.used_percent > 85 ? 'amber' : 'green'}>{persen(c.used_percent, 0)}</Badge>
                    </td>
                  </tr>
                ))}
                <tr className="row-total">
                  <td>TOTAL</td>
                  <td className="num">{rupiah(t.planned)}</td>
                  <td className="num">{rupiah(t.itemized)}</td>
                  <td className="num">{rupiah(t.paid)}</td>
                  <td className={`num ${t.category_gap < 0 ? 'danger-text' : 'ok-text'}`}>{rupiah(Math.abs(t.category_gap))}</td>
                  <td className="num">{persen(t.planned > 0 ? (t.itemized / t.planned) * 100 : 0, 0)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Card>

        <div className="grid grid-2">
          <Card
            title="Item terbesar"
            right={
              <div className="tabs no-print" style={{ border: 0, margin: 0 }}>
                {[10, 20, 50].map((n) => (
                  <button key={n} type="button" className={top === n ? 'is-active' : ''} onClick={() => setTop(n)}>
                    {n}
                  </button>
                ))}
              </div>
            }
          >
            <div className="table-wrap">
              <table className="data compact">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th className="num">Subtotal</th>
                    <th className="num">Bayar</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {byValue.slice(0, top).map((i) => (
                    <tr key={i.id}>
                      <td>
                        {i.name}
                        <div className="muted" style={{ fontSize: 12 }}>{i.vendor || '—'}</div>
                      </td>
                      <td className="num">{rupiah(i.total)}</td>
                      <td className="num">{rupiah(i.paid)}</td>
                      <td>
                        <Badge tone={i.status === 'lunas' ? 'green' : i.status === 'deal' ? 'primary' : i.status === 'negosiasi' ? 'amber' : 'gray'}>
                          {statusLabel[i.status] || i.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                  {byValue.length === 0 && (
                    <tr>
                      <td colSpan={4} className="hint">Belum ada item.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="stack">
            <Card title="Pembayaran per bulan">
              <Trend monthly={summary?.monthly || {}} budget={t.itemized} />
            </Card>
            <Card title="Metode pembayaran">
              {byMethod.length === 0 ? (
                <p className="hint">Belum ada pembayaran tercatat.</p>
              ) : (
                <div className="stack-sm">
                  {byMethod.map(([m, v]) => (
                    <div key={m}>
                      <div className="row" style={{ justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
                        <span>{metodeLabel[m] || m}</span>
                        <span className="muted">
                          {rupiah(v)} · {persen(t.paid > 0 ? (v / t.paid) * 100 : 0, 1)}
                        </span>
                      </div>
                      <div className="progress thin">
                        <span style={{ width: `${t.paid > 0 ? Math.min(100, (v / t.paid) * 100) : 0}%`, background: methodColors[m] || 'var(--primary)' }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>

        <div className="grid grid-2">
          <Card title="Tanggungan biaya">
            {funders.length === 0 ? (
              <p className="hint">Belum ada pembagi beban. Isi di menu Tanggungan agar laporan lengkap.</p>
            ) : (
              <div className="table-wrap">
                <table className="data compact">
                  <thead>
                    <tr>
                      <th>Pihak</th>
                      <th className="num">Porsi</th>
                      <th className="num">Alokasi</th>
                      <th className="num">Setor</th>
                      <th className="num">Kurang</th>
                    </tr>
                  </thead>
                  <tbody>
                    {funders.map((f) => (
                      <tr key={f.id}>
                        <td>{f.name}</td>
                        <td className="num">{persen(f.share_percent, 1)}</td>
                        <td className="num">{rupiah(f.allocation)}</td>
                        <td className="num">{rupiah(f.paid_amount)}</td>
                        <td className={`num ${f.remaining > 0 ? 'danger-text' : 'ok-text'}`}>{f.remaining > 0 ? rupiah(f.remaining) : 'beres'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card title="Kewajiban vendor berikutnya">
            {unpaid.length === 0 ? (
              <Empty icon="check" title="Semua lunas" text="Tidak ada sisa pembayaran vendor. Selamat, acara Anda sudah beres secara keuangan." />
            ) : (
              <div className="list">
                {unpaid.slice(0, 8).map((i) => (
                  <div key={i.id} className="list-item">
                    <div className="body">
                      <div className="t1">{i.name}</div>
                      <div className="t2">
                        {i.vendor || 'tanpa vendor'} · {persen(i.percent_paid, 0)} terbayar
                      </div>
                      <Progress value={i.percent_paid} thin tone={i.percent_paid > 0 ? 'amber' : 'red'} />
                    </div>
                    <div className="money">{rupiah(i.remaining)}</div>
                  </div>
                ))}
              </div>
            )}
            {unpaid.length > 8 && <p className="hint" style={{ marginTop: 10 }}>+{angka(unpaid.length - 8)} item lain masih memiliki sisa.</p>}
          </Card>
        </div>

        <div className="grid grid-3">
          <Card title="Posisi anggaran">
            <div className="stack-sm">
              <Line label="Wajib ada" value={rupiah(t.required_total)} />
              <Line label="Opsional" value={rupiah(t.optional_total)} />
              <Line label="Komitmen vendor" value={rupiah(t.committed)} />
              <Line label="Sudah terbayar" value={rupiah(t.paid)} />
              <div className="divider" />
              <Line label="Sisa pagu" value={rupiah(t.budget_gap)} strong />
              <div className={t.budget_gap < 0 ? 'insight danger' : 'insight success'}>
                <Icon name={t.budget_gap < 0 ? 'warn' : 'check'} size={16} />
                <span>
                  {t.budget_gap < 0
                    ? `Rincian melewati pagu ${rupiah(Math.abs(t.budget_gap))}.`
                    : `Masih ada ruang ${rupiah(t.budget_gap)} di bawah pagu.`}
                </span>
              </div>
            </div>
          </Card>

          <Card title="Efisiensi">
            <div className="stack-sm">
              <Line label="Target tamu" value={angka(ev?.guest_target || 0)} plain />
              <Line label="Biaya per tamu" value={rupiah(t.per_guest_cost)} strong />
              <Line label="Item anggaran" value={`${angka(t.item_count)} item`} plain />
              <Line label="Kategori" value={`${angka(t.category_count)} (lebih pagu: ${angka(t.over_categories)})`} plain />
              <div className="divider" />
              <p className="hint" style={{ lineHeight: 1.55 }}>
                Bandingkan biaya per tamu dengan couples lain di kota Anda sebelum menambah item opsional. Menambah 50 tamu biasanya menaikkan catering + gedung + dekorasi secara bersamaan.
              </p>
            </div>
          </Card>

          <Card title="Checklist persiapan">
            <div className="stack-sm">
              <Progress value={summary?.progress?.percent || 0} label="Progres tugas" tone="green" />
              <Line label="Selesai" value={`${angka(summary?.progress?.task_done || 0)} / ${angka(summary?.progress?.task_total || 0)}`} plain />
              <Line label="Terlambat" value={angka(summary?.progress?.task_late || 0)} plain highlight={(summary?.progress?.task_late || 0) > 0} />
              <Line label="≤14 hari" value={angka(summary?.progress?.task_due14 || 0)} plain />
              <div className="divider" />
              <p className="hint" style={{ lineHeight: 1.55 }}>
                Hitung mundur: {t.days_left === null ? 'tanggal belum diisi' : t.days_left >= 0 ? `${angka(t.days_left)} hari lagi` : `sudah lewat ${angka(Math.abs(t.days_left))} hari`}
              </p>
            </div>
          </Card>
        </div>

        {insights.length > 0 && (
          <Card title="Temuan otomatis" className="no-print">
            <div className="stack-sm">
              {insights.map((i, idx) => (
                <div key={idx} className={`insight ${i.level}`}>
                  <Icon name={i.level === 'success' ? 'check' : i.level === 'info' ? 'info' : 'warn'} size={16} />
                  <span>{i.text}</span>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}

function Line({ label, value, strong = false, plain = false, highlight = false }) {
  return (
    <div className="row" style={{ justifyContent: 'space-between', fontSize: 13.5, alignItems: 'baseline' }}>
      <span className="muted">{label}</span>
      <strong className={highlight ? 'danger-text' : ''} style={strong ? { fontSize: 15 } : plain ? { fontWeight: 600 } : { fontVariantNumeric: 'tabular-nums' }}>
        {value}
      </strong>
    </div>
  );
}
