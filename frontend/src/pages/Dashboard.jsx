import { useMemo } from 'react';
import { useApp } from '../lib/store.jsx';
import { Badge, Card, Empty, Icon, Progress, Stat } from '../components/ui.jsx';
import { BudgetBars, Donut, Trend } from '../components/charts.jsx';
import { angka, hitungMundur, rupiah, statusLabel, tanggalPendek, shortMoney } from '../lib/format.js';

export default function Dashboard({ onNavigate }) {
  const { summary, insights, eventId } = useApp();

  const donutData = useMemo(() => {
    if (!summary) return [];
    return [...summary.categories]
      .filter((c) => c.itemized > 0)
      .sort((a, b) => b.itemized - a.itemized)
      .slice(0, 8)
      .map((c) => ({ label: c.name, value: c.itemized, color: c.color }));
  }, [summary]);

  const unpaidTop = useMemo(() => {
    if (!summary) return [];
    return [...summary.items]
      .filter((i) => i.remaining > 0)
      .sort((a, b) => b.remaining - a.remaining)
      .slice(0, 6);
  }, [summary]);

  const nextTasks = useMemo(() => {
    if (!summary) return [];
    return summary.checklist
      .filter((t) => t.done !== 1 && t.due_date)
      .sort((a, b) => (a.due_date < b.due_date ? -1 : 1))
      .slice(0, 5);
  }, [summary]);

  if (!summary) {
    return (
      <Card>
        <Empty title="Belum ada acara" text="Buat acara pertama untuk mulai menyusun anggaran." icon="ring" action={<button type="button" className="btn btn-primary" onClick={() => onNavigate('pengaturan')}>Ke pengaturan</button>} />
      </Card>
    );
  }

  const t = summary.totals;
  const sc = summary.status_counts || {};
  const cd = hitungMundur(summary.event.reception_date || summary.event.akad_date);
  const overBudget = t.budget_gap < 0;
  const health = t.total_budget > 0 ? Math.min(100, t.used_percent) : t.itemized > 0 ? 100 : 0;

  return (
    <div className="stack">
      <div className="grid grid-stats">
        <Stat
          label="Pagu total"
          value={shortMoney(t.total_budget)}
          foot={t.total_budget > 0 ? `${persenText(t.used_percent)} terpakai dari pagu` : 'Belum diisi — tentukan plafon di Pengaturan'}
          tone={overBudget ? 'var(--red)' : 'var(--primary)'}
          trend={overBudget ? 'down' : ''}
        />
        <Stat
          label="Total rincian item"
          value={shortMoney(t.itemized)}
          foot={`${angka(t.item_count)} item · ${angka(t.category_count)} kategori`}
          tone="var(--rose)"
        />
        <Stat label="Sudah dibayar" value={shortMoney(t.paid)} foot={`${persenText(t.paid_percent)} dari rincian · ${angka(t.item_count - t.unpaid_items)} item lunas/DP`} tone="var(--green)" trend="up" />
        <Stat label="Sisa kewajiban" value={shortMoney(t.remaining)} foot={`${angka(t.unpaid_items)} item belum dibayar sama sekali`} tone="var(--amber)" />
      </div>

      <div className="grid split-70-30">
        <div className="stack">
          <Card
            title="Pagu vs realisasi per kategori"
            hint="garis gelap = batas pagu"
            right={
              <button type="button" className="btn btn-sm" onClick={() => onNavigate('anggaran')}>
                Kelola <Icon name="chevron" size={14} />
              </button>
            }
          >
            {t.over_categories > 0 && (
              <div className="insight warning" style={{ marginBottom: 14 }}>
                <Icon name="warn" size={16} />
                <span>
                  {angka(t.over_categories)} kategori melewati pagunya. Periksa <strong>{summary.categories.filter((c) => c.variance < 0).map((c) => c.name).join(', ')}</strong>.
                </span>
              </div>
            )}
            <BudgetBars rows={summary.categories} onSelect={() => onNavigate('anggaran')} />
          </Card>

          <div className="grid grid-2">
            <Card title="Porsi anggaran" hint={`${angka(donutData.length)} pos terbesar`}>
              <Donut data={donutData} centerTop={shortMoney(t.itemized)} centerBottom="total rincian" />
            </Card>

            <Card title="Arus pembayaran" hint="total keluar per bulan">
              <Trend monthly={summary.monthly} budget={t.total_budget} />
            </Card>
          </div>

          <Card title="Prioritas bayar berikutnya" hint="sisa nilai terbesar">
            {unpaidTop.length === 0 ? (
              <p className="hint">Semua item sudah terbayar penuh. 🎉</p>
            ) : (
              <div className="list">
                {unpaidTop.map((i) => (
                  <div className="list-item" key={i.id}>
                    <span className="dot" style={{ background: summary.categories.find((c) => c.id === Number(i.category_id))?.color || '#94a3b8', width: 10, height: 10 }} />
                    <div className="body">
                      <div className="t1">{i.name}</div>
                      <div className="t2">
                        {i.vendor || 'vendor belum dipilih'} · {statusLabel[i.status]}
                        {i.due_date ? ` · tempo ${tanggalPendek(i.due_date)}` : ''}
                      </div>
                      <Progress value={i.percent_paid} thin tone={i.percent_paid >= 100 ? 'green' : 'amber'} />
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div className="money">{rupiah(i.remaining)}</div>
                      <div className="t2">dari {rupiah(i.total)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="stack">
          <Card>
            <div className="row" style={{ gap: 14, alignItems: 'flex-start' }}>
              <div style={{ flex: 1 }}>
                <div className="label" style={{ fontSize: 11.5, textTransform: 'uppercase', letterSpacing: 0.7, color: 'var(--muted)', fontWeight: 700 }}>
                  Hitung mundur
                </div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 34, marginTop: 4, lineHeight: 1.1 }}>{cd ? cd.label : '—'}</div>
                <div className="hint" style={{ marginTop: 4 }}>
                  {summary.event.reception_date ? `Resepsi ${tanggalPendek(summary.event.reception_date)}` : 'Tanggal resepsi belum diisi'}
                  {summary.event.venue ? ` · ${summary.event.venue}` : ''}
                </div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div className="avatar" style={{ width: 44, height: 44, fontSize: 15 }}>
                  <Icon name="ring" size={22} />
                </div>
                <div className="hint" style={{ marginTop: 6, maxWidth: 90 }}>
                  {summary.event.bride_name || '—'} &amp; {summary.event.groom_name || '—'}
                </div>
              </div>
            </div>

            <div style={{ marginTop: 16 }}>
              <Progress value={health} tone={overBudget ? 'red' : health > 85 ? 'amber' : ''} label={`${overBudget ? 'Melebihi pagu' : 'Pakai pagu'} · ${shortMoney(t.itemized)} / ${shortMoney(t.total_budget)}`} />
            </div>
            <div className="row tight" style={{ marginTop: 12 }}>
              <Badge tone="gray">{angka(sc.rencana)} rencana</Badge>
              <Badge tone="amber">{angka(sc.negosiasi)} negosiasi</Badge>
              <Badge tone="primary">{angka(sc.deal)} deal</Badge>
              <Badge tone="green">{angka(sc.lunas)} lunas</Badge>
            </div>
          </Card>

          <Card title="Catatan otomatis" hint={`${angka(insights.length)} temuan`}>
            <div className="stack-sm">
              {insights.map((i, idx) => (
                <div className={`insight ${i.level}`} key={idx}>
                  <Icon name={i.level === 'danger' ? 'warn' : i.level === 'success' ? 'check' : 'info'} size={16} />
                  <span>{i.text}</span>
                </div>
              ))}
            </div>
          </Card>

          <Card
            title="Tugas terdekat"
            right={
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => onNavigate('checklist')}>
                Semua <Icon name="chevron" size={14} />
              </button>
            }
          >
            {nextTasks.length === 0 ? (
              <p className="hint">Tidak ada tugas terbuka. Tambahkan dari menu Checklist.</p>
            ) : (
              <div className="list">
                {nextTasks.map((task) => {
                  const info = hitungMundur(task.due_date);
                  return (
                    <div className="list-item" key={task.id}>
                      <div className="body">
                        <div className="t1">{task.title}</div>
                        <div className="t2">
                          {task.category} · {tanggalPendek(task.due_date)}
                        </div>
                      </div>
                      <Badge tone={info?.phase === 'past' ? 'red' : info?.phase === 'urgent' ? 'amber' : 'gray'}>{info?.phase === 'past' ? `molor ${Math.abs(info.days)}h` : info?.label}</Badge>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <Card title="Biaya per tamu">
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 27 }}>{t.per_guest_cost ? rupiah(t.per_guest_cost) : '—'}</div>
            <p className="hint" style={{ marginTop: 4 }}>
              {summary.event.guest_target ? `${angka(summary.event.guest_target)} tamu · total rincian ${shortMoney(t.itemized)}` : 'Isi target tamu di Pengaturan untuk angka ini.'}
            </p>
            <div style={{ marginTop: 12 }}>
              <Progress value={t.required_total} max={Math.max(1, t.itemized)} tone="green" label={`Item wajib ${shortMoney(t.required_total)} · opsional ${shortMoney(t.optional_total)}`} thin />
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

const persenText = (n) => `${(Number(n) || 0).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`;
