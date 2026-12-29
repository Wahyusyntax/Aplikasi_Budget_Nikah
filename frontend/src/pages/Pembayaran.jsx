import { useMemo, useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { api } from '../lib/api.js';
import { Badge, Card, Confirm, Empty, Field, Icon, Modal, MoneyInput, Stat } from '../components/ui.jsx';
import { angka, bulanLabel, metodeLabel, rupiah, shortMoney, todayISO } from '../lib/format.js';

const BLANK = { id: 0, item_id: '', label: '', amount: 0, paid_at: '', method: 'transfer', payer: '', note: '' };

export default function Pembayaran() {
  const { summary, eventId, run } = useApp();
  const [modal, setModal] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [method, setMethod] = useState('');
  const [month, setMonth] = useState('');

  const payments = summary?.payments || [];
  const months = useMemo(() => [...new Set(payments.map((p) => String(p.paid_at).slice(0, 7)))].sort().reverse(), [payments]);

  const rows = useMemo(
    () =>
      payments.filter((p) => (!method || p.method === method) && (!month || String(p.paid_at).startsWith(month))).sort((a, b) => (a.paid_at < b.paid_at ? 1 : a.paid_at > b.paid_at ? -1 : b.id - a.id)),
    [payments, method, month],
  );

  const grouped = useMemo(() => {
    const map = new Map();
    rows.forEach((p) => {
      const key = String(p.paid_at).slice(0, 7);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(p);
    });
    return [...map.entries()];
  }, [rows]);

  const totalShown = rows.reduce((a, p) => a + p.amount, 0);
  const t = summary?.totals;
  const biggest = rows.reduce((a, p) => (p.amount > (a?.amount || 0) ? p : a), null);
  const viaTransfer = rows.filter((p) => p.method === 'transfer').reduce((a, p) => a + p.amount, 0);

  async function save(form) {
    const body = { ...form, event_id: eventId, item_id: form.item_id || null };
    if (form.id) await run(() => api.put(`api/payments/${form.id}`, body), 'Pembayaran diperbarui.');
    else await run(() => api.post('api/payments', body), 'Pembayaran dicatat.');
    setModal(null);
  }

  if (!summary) return null;

  return (
    <div className="stack">
      <div className="grid grid-stats">
        <Stat label="Total dibayar" value={shortMoney(t.paid)} foot={`${persenStr(t.paid_percent)} dari rincian ${shortMoney(t.itemized)}`} tone="var(--green)" trend="up" />
        <Stat label="Sisa kewajiban" value={shortMoney(t.remaining)} foot={`${angka(t.unpaid_items)} item belum ada pembayaran`} tone="var(--amber)" />
        <Stat label="Transaksi tercatat" value={`${angka(payments.length)}×`} foot={months.length ? `tersebar di ${angka(months.length)} bulan` : 'belum ada bulan'} tone="var(--primary)" />
        <Stat label="Rata-rata per transaksi" value={shortMoney(payments.length ? t.paid / payments.length : 0)} foot={biggest ? `terbesar ${shortMoney(biggest.amount)}` : '—'} tone="var(--rose)" />
      </div>

      <Card>
        <div className="row" style={{ gap: 10 }}>
          <select className="select" style={{ width: 'auto', minWidth: 150 }} value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Saring bulan">
            <option value="">Semua bulan</option>
            {months.map((m) => (
              <option key={m} value={m}>
                {bulanLabel(m)}
              </option>
            ))}
          </select>
          <select className="select" style={{ width: 'auto' }} value={method} onChange={(e) => setMethod(e.target.value)} aria-label="Saring metode">
            <option value="">Semua metode</option>
            {Object.entries(metodeLabel).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <span className="hint">
            {angka(rows.length)} transaksi · {rupiah(totalShown)}
            {viaTransfer > 0 ? ` · transfer ${shortMoney(viaTransfer)}` : ''}
          </span>
          <div className="spacer" />
          <button type="button" className="btn btn-primary" onClick={() => setModal({ ...BLANK, paid_at: todayISO() })}>
            <Icon name="plus" size={16} /> Catat pembayaran
          </button>
        </div>
      </Card>

      {grouped.length === 0 ? (
        <Card>
          <Empty
            icon="receipt"
            title={payments.length === 0 ? 'Belum ada pembayaran' : 'Tidak ada transaksi pada filter ini'}
            text={
              payments.length === 0
                ? 'Catat tiap DP dan pelunasan vendor di sini supaya sisa kewajiban selalu kelihatan.'
                : 'Coba ganti bulan atau metode.'
            }
            action={
              payments.length === 0 ? (
                <button type="button" className="btn btn-primary" onClick={() => setModal({ ...BLANK, paid_at: todayISO() })}>
                  Catat pembayaran pertama
                </button>
              ) : null
            }
          />
        </Card>
      ) : (
        grouped.map(([m, list]) => (
          <Card key={m} title={bulanLabel(m)} hint={`${angka(list.length)} transaksi`} right={<strong style={{ fontVariantNumeric: 'tabular-nums' }}>{rupiah(list.reduce((a, p) => a + p.amount, 0))}</strong>}>
            <div className="list">
              {list.map((p) => (
                <div className="list-item" key={p.id}>
                  <span className="avatar" style={{ width: 36, height: 36, fontSize: 12, background: 'var(--primary-soft)', color: 'var(--primary-dark)' }}>
                    {new Date(`${p.paid_at}T00:00:00`).getDate()}
                  </span>
                  <div className="body">
                    <div className="t1">{p.label}</div>
                    <div className="t2">
                      {p.item_name ? `untuk: ${p.item_name} · ` : 'pembayaran umum · '}
                      {metodeLabel[p.method] || p.method}
                      {p.payer ? ` · sumber: ${p.payer}` : ''}
                      {p.note ? ` · ${p.note}` : ''}
                    </div>
                  </div>
                  <div className="money">{rupiah(p.amount)}</div>
                  <div className="cell-actions">
                    <button type="button" className="btn btn-sm btn-ghost" title="Ubah" onClick={() => setModal({ ...p, item_id: p.item_id || '' })}>
                      <Icon name="edit" size={15} />
                    </button>
                    <button type="button" className="btn btn-sm btn-ghost" title="Hapus" onClick={() => setConfirm(p)}>
                      <Icon name="trash" size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        ))
      )}

      {modal && <PaymentForm form={modal} setForm={setModal} items={summary.items} onSave={save} />}

      {confirm && (
        <Confirm
          title="Hapus pembayaran?"
          text={`"${confirm.label}" senilai ${rupiah(confirm.amount)} akan dihapus dari catatan. Status item akan dihitung ulang.`}
          onCancel={() => setConfirm(null)}
          onConfirm={async () => {
            await run(() => api.del(`api/payments/${confirm.id}`, { event_id: eventId }), 'Pembayaran dihapus.');
            setConfirm(null);
          }}
        />
      )}
    </div>
  );
}

function PaymentForm({ form, setForm, items, onSave }) {
  const [saving, setSaving] = useState(false);
  const [fields, setFields] = useState({});
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const chosen = items.find((i) => i.id === Number(form.item_id));
  const unpaidItems = items.filter((i) => i.remaining > 0 || i.id === Number(form.item_id));

  return (
    <Modal
      title={form.id ? 'Ubah pembayaran' : 'Catat pembayaran'}
      onClose={() => setForm(null)}
      footer={
        <>
          <button type="button" className="btn" onClick={() => setForm(null)}>
            Batal
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={saving}
            onClick={async (e) => {
              e.preventDefault();
              setFields({});
              if (!form.label?.trim()) {
                setFields({ label: 'Uraian wajib diisi.' });
                return;
              }
              if (!Number(form.amount)) {
                setFields({ amount: 'Nominal harus lebih besar dari nol.' });
                return;
              }
              setSaving(true);
              try {
                await onSave(form);
              } catch (err) {
                setFields(err.fields || {});
              } finally {
                setSaving(false);
              }
            }}
          >
            {saving ? 'Menyimpan…' : 'Simpan'}
          </button>
        </>
      }
    >
      <div className="form-grid">
        <Field label="Item anggaran (opsional)" className="full" error={fields.item_id} hint="Pilih agar progres item ikut terhitung. Kosongkan untuk biaya lain-lain.">
          <select className="select" value={form.item_id ?? ''} onChange={(e) => {
            const id = e.target.value;
            const it = items.find((x) => x.id === Number(id));
            setForm((f) => ({ ...f, item_id: id, label: it && !f.label ? `Pembayaran ${it.name}` : f.label, amount: it && !f.amount ? it.remaining : f.amount }));
          }}>
            <option value="">— tidak terhubung ke item —</option>
            {unpaidItems.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name} (sisa {shortMoney(i.remaining)})
              </option>
            ))}
          </select>
        </Field>

        <Field label="Uraian" className="full" error={fields.label}>
          <input className={`input ${fields.label ? 'is-error' : ''}`} autoFocus value={form.label} onChange={(e) => set('label')(e.target.value)} placeholder="mis. DP 30% katering" />
        </Field>

        <Field label="Nominal" error={fields.amount}>
          <MoneyInput value={form.amount} onChange={set('amount')} />
        </Field>

        <Field label="Tanggal bayar" error={fields.paid_at}>
          <input className={`input ${fields.paid_at ? 'is-error' : ''}`} type="date" value={form.paid_at || ''} onChange={(e) => set('paid_at')(e.target.value)} />
        </Field>

        <Field label="Metode" error={fields.method}>
          <select className="select" value={form.method} onChange={(e) => set('method')(e.target.value)}>
            {Object.entries(metodeLabel).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Sumber dana" error={fields.payer} hint="mis. tabungan bersama, keluarga istri">
          <input className="input" value={form.payer || ''} onChange={(e) => set('payer')(e.target.value)} placeholder="opsional" />
        </Field>

        <Field label="Catatan" className="full" error={fields.note}>
          <input className="input" value={form.note || ''} onChange={(e) => set('note')(e.target.value)} placeholder="mis. bukti transfer № 8821" />
        </Field>
      </div>

      {chosen && (
        <div className="insight info">
          <Icon name="info" size={16} />
          <span>
            {chosen.name}: tagihan {rupiah(chosen.total)}, tercatat {rupiah(chosen.paid)}, sisa {rupiah(chosen.remaining)}. Bila total bayar ≥ tagihan, status item otomatis menjadi Lunas.
          </span>
        </div>
      )}
    </Modal>
  );
}

const persenStr = (n) => `${(Number(n) || 0).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`;
