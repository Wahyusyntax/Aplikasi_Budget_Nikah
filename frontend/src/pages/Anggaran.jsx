import { useMemo, useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { api } from '../lib/api.js';
import { Badge, Card, Confirm, Empty, Field, Icon, Modal, MoneyInput, Progress } from '../components/ui.jsx';
import { angka, parseNumber, rupiah, shortMoney, statusLabel, tanggalPendek, todayISO } from '../lib/format.js';

const BLANK_ITEM = { id: 0, category_id: '', name: '', vendor: '', unit: 'paket', qty: 1, unit_price: 0, is_required: 1, status: 'rencana', due_date: '', notes: '' };
const BLANK_CAT = { id: 0, name: '', color: '#6366f1', planned_amount: 0, sort_order: 99 };
const COLORS = ['#6366f1', '#e8508c', '#f97316', '#14b8a6', '#0ea5e9', '#a855f7', '#eab308', '#22c55e', '#64748b', '#78716c', '#ef4444', '#3f6212'];

export default function Anggaran() {
  const { summary, eventId, run, toast } = useApp();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [status, setStatus] = useState('');
  const [itemModal, setItemModal] = useState(null);
  const [catModal, setCatModal] = useState(null);
  const [payModal, setPayModal] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [showCats, setShowCats] = useState(true);

  const items = summary?.items || [];
  const cats = summary?.categories || [];

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return items.filter((i) => {
      if (cat && String(i.category_id) !== String(cat)) return false;
      if (status && i.status !== status) return false;
      if (!needle) return true;
      return [i.name, i.vendor, i.notes, i.unit].filter(Boolean).some((v) => String(v).toLowerCase().includes(needle));
    });
  }, [items, q, cat, status]);

  const shownTotal = filtered.reduce((a, i) => a + i.total, 0);
  const shownPaid = filtered.reduce((a, i) => a + i.paid, 0);

  const catOf = (id) => cats.find((c) => c.id === Number(id));

  async function saveItem(form) {
    const body = { ...form, event_id: eventId, category_id: form.category_id || null };
    if (form.id) await run(() => api.put(`api/items/${form.id}`, body), 'Item diperbarui.');
    else await run(() => api.post('api/items', body), 'Item ditambahkan.');
    setItemModal(null);
  }

  async function saveCat(form) {
    const body = { ...form, event_id: eventId };
    if (form.id) await run(() => api.put(`api/categories/${form.id}`, body), 'Kategori diperbarui.');
    else await run(() => api.post('api/categories', body), 'Kategori ditambahkan.');
    setCatModal(null);
  }

  async function applyTemplate() {
    await run(() => api.post(`api/events/${eventId}/apply-template`, { event_id: eventId }), 'Template kategori diterapkan.');
  }

  return (
    <div className="stack">
      <Card>
        <div className="row" style={{ gap: 10 }}>
          <div style={{ position: 'relative', flex: '1 1 230px', minWidth: 180 }}>
            <span style={{ position: 'absolute', left: 11, top: 11, color: 'var(--muted)' }}>
              <Icon name="search" size={16} />
            </span>
            <input className="input" style={{ paddingLeft: 34 }} placeholder="Cari item atau vendor…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari item" />
          </div>

          <select className="select" style={{ width: 'auto', minWidth: 160 }} value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Saring kategori">
            <option value="">Semua kategori</option>
            {cats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select className="select" style={{ width: 'auto' }} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Saring status">
            <option value="">Semua status</option>
            {Object.entries(statusLabel).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>

          <div className="spacer" />

          <button type="button" className="btn" onClick={() => setShowCats((s) => !s)}>
            <Icon name="budget" size={16} /> {showCats ? 'Sembunyikan pagu' : 'Tampilkan pagu'}
          </button>
          <button type="button" className="btn" onClick={() => setCatModal({ ...BLANK_CAT })}>
            <Icon name="plus" size={16} /> Kategori
          </button>
          <button type="button" className="btn btn-primary" onClick={() => setItemModal({ ...BLANK_ITEM, category_id: cat || BLANK_ITEM.category_id })}>
            <Icon name="plus" size={16} /> Item anggaran
          </button>
        </div>

        <div className="row tight" style={{ marginTop: 12, fontSize: 13, color: 'var(--muted)' }}>
          <span>
            {angka(filtered.length)} item ditampilkan · subtotal <strong style={{ color: 'var(--ink)' }}>{rupiah(shownTotal)}</strong> · terbayar{' '}
            <strong style={{ color: 'var(--ink)' }}>{rupiah(shownPaid)}</strong>
          </span>
          {(q || cat || status) && (
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => { setQ(''); setCat(''); setStatus(''); }}>
              Reset filter
            </button>
          )}
        </div>
      </Card>

      {showCats && (
        <div className="grid grid-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(232px, 1fr))' }}>
          {cats.map((c) => {
            const over = c.planned_amount > 0 && c.itemized > c.planned_amount;
            return (
              <div className="card" key={c.id} style={{ padding: 14, borderLeft: `4px solid ${c.color}` }}>
                <div className="row tight" style={{ gap: 7 }}>
                  <strong style={{ fontSize: 13.8 }}>{c.name}</strong>
                  <div className="spacer" />
                  <button type="button" className="btn btn-sm btn-ghost" title="Ubah kategori" onClick={() => setCatModal({ ...c })}>
                    <Icon name="edit" size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    title="Samaratakan pagu dengan total item"
                    onClick={() => run(() => api.post(`api/categories/${c.id}/sync-pagu`, { event_id: eventId }), 'Pagu disesuaikan dengan total item.')}
                  >
                    <Icon name="target" size={14} />
                  </button>
                  <button type="button" className="btn btn-sm btn-ghost" title="Hapus kategori" onClick={() => setConfirm({ kind: 'cat', id: c.id, name: c.name })}>
                    <Icon name="trash" size={14} />
                  </button>
                </div>

                <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginTop: 8 }}>
                  <span style={{ fontFamily: 'var(--font-display)', fontSize: 19 }}>{shortMoney(c.itemized)}</span>
                  <span className="hint">/ {shortMoney(c.planned_amount)}</span>
                </div>
                <div style={{ marginTop: 8 }}>
                  <Progress value={Math.min(c.itemized, c.planned_amount || c.itemized)} max={Math.max(1, c.planned_amount || c.itemized)} tone={over ? 'red' : ''} thin />
                </div>
                <div className="row tight" style={{ marginTop: 8 }}>
                  <Badge tone={over ? 'red' : c.planned_amount === 0 ? 'gray' : 'green'}>{over ? `lebih ${shortMoney(Math.abs(c.variance))}` : `sisa ${shortMoney(c.variance)}`}</Badge>
                  <Badge tone="gray">{angka(c.item_count)} item</Badge>
                  <Badge tone="rose">{angka(c.share_percent, 1)}% porsi</Badge>
                </div>
              </div>
            );
          })}
          {cats.length === 0 && (
            <Card className="card" style={{ gridColumn: '1 / -1' }}>
              <Empty
                title="Belum ada kategori"
                text="Kategori adalah pagu per pos (catering, gedung, MUA, dst). Tambahkan manual atau pakai template 11 pos umum."
                action={
                  <div className="row" style={{ justifyContent: 'center' }}>
                    <button type="button" className="btn btn-primary" onClick={applyTemplate}>
                      <Icon name="spark" size={16} /> Terapkan template
                    </button>
                    <button type="button" className="btn" onClick={() => setCatModal({ ...BLANK_CAT })}>
                      Tambah manual
                    </button>
                  </div>
                }
              />
            </Card>
          )}
        </div>
      )}

      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th style={{ width: '26%' }}>Item</th>
              <th>Kategori</th>
              <th className="num">Qty</th>
              <th className="num">Harga satuan</th>
              <th className="num">Subtotal</th>
              <th style={{ width: '15%' }}>Terbayar</th>
              <th>Status</th>
              <th className="num">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((i) => {
              const c = catOf(i.category_id);
              return (
                <tr key={i.id}>
                  <td>
                    <div className="name">{i.name}</div>
                    <div className="sub">
                      {i.vendor || 'vendor belum dipilih'}
                      {i.is_required === 0 ? ' · opsional' : ''}
                      {i.due_date ? ` · tempo ${tanggalPendek(i.due_date)}` : ''}
                    </div>
                  </td>
                  <td>
                    {c ? (
                      <span className="badge gray">
                        <i className="dot" style={{ background: c.color }} />
                        {c.name}
                      </span>
                    ) : (
                      <span className="badge amber">tanpa kategori</span>
                    )}
                  </td>
                  <td className="num">
                    {i.qty.toLocaleString('id-ID')} <span className="sub">{i.unit}</span>
                  </td>
                  <td className="num">{rupiah(i.unit_price)}</td>
                  <td className="num">
                    <strong>{rupiah(i.total)}</strong>
                  </td>
                  <td>
                    <div className="hint" style={{ marginBottom: 4, color: 'var(--ink-2)' }}>
                      {rupiah(i.paid)} <span style={{ color: 'var(--muted)' }}>· sisa {shortMoney(i.remaining)}</span>
                    </div>
                    <Progress value={i.percent_paid} thin tone={i.percent_paid >= 100 ? 'green' : i.paid > 0 ? '' : 'amber'} />
                  </td>
                  <td>
                    <Badge tone={i.status === 'lunas' ? 'green' : i.status === 'deal' ? 'primary' : i.status === 'negosiasi' ? 'amber' : 'gray'}>{statusLabel[i.status]}</Badge>
                  </td>
                  <td>
                    <div className="cell-actions">
                      <button type="button" className="btn btn-sm btn-ghost" title="Buatkan DP / pelunasan" onClick={() => setPayModal(i)}>
                        <Icon name="bolt" size={15} />
                      </button>
                      <button type="button" className="btn btn-sm btn-ghost" title="Salin item" onClick={() => run(() => api.post(`api/items/${i.id}/clone`, { event_id: eventId }), 'Item disalin.')}>
                        <Icon name="copy" size={15} />
                      </button>
                      <button type="button" className="btn btn-sm btn-ghost" title="Ubah item" onClick={() => setItemModal({ ...i, due_date: i.due_date || '' })}>
                        <Icon name="edit" size={15} />
                      </button>
                      <button type="button" className="btn btn-sm btn-ghost" title="Hapus item" onClick={() => setConfirm({ kind: 'item', id: i.id, name: i.name })}>
                        <Icon name="trash" size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
          {filtered.length > 0 && (
            <tfoot>
              <tr>
                <td colSpan={4}>Subtotal {angka(filtered.length)} item</td>
                <td className="num">{rupiah(shownTotal)}</td>
                <td className="num">{rupiah(shownPaid)}</td>
                <td colSpan={2}>
                  <span className="badge rose">sisa {rupiah(shownTotal - shownPaid)}</span>
                </td>
              </tr>
            </tfoot>
          )}
        </table>

        {filtered.length === 0 && (
          <Empty
            title={items.length === 0 ? 'Belum ada item anggaran' : 'Tidak ada item yang cocok'}
            text={
              items.length === 0
                ? 'Mulai dari item paling besar biasanya: catering dan gedung. Sisanya bisa menyusul.'
                : 'Coba ubah kata kunci atau reset filter.'
            }
            action={
              items.length === 0 ? (
                <button type="button" className="btn btn-primary" onClick={() => setItemModal({ ...BLANK_ITEM, category_id: cat || '' })}>
                  <Icon name="plus" size={16} /> Tambah item pertama
                </button>
              ) : null
            }
          />
        )}
      </div>

      {itemModal && <ItemForm form={itemModal} setForm={setItemModal} cats={cats} onSave={saveItem} eventId={eventId} toast={toast} />}
      {catModal && <CategoryForm form={catModal} setForm={setCatModal} onSave={saveCat} summary={summary} />}
      {payModal && <QuickPay item={payModal} onClose={() => setPayModal(null)} onDone={() => setPayModal(null)} />}

      {confirm && (
        <Confirm
          title={confirm.kind === 'cat' ? 'Hapus kategori?' : 'Hapus item?'}
          text={
            confirm.kind === 'cat'
              ? `Kategori "${confirm.name}" dihapus. Item di dalamnya tidak ikut terhapus, tetapi menjadi tanpa kategori.`
              : `Item "${confirm.name}" beserta riwayat pembayarannya akan dihapus permanen.`
          }
          onCancel={() => setConfirm(null)}
          onConfirm={async () => {
            if (confirm.kind === 'cat') await run(() => api.del(`api/categories/${confirm.id}`, { event_id: eventId }), 'Kategori dihapus.');
            else await run(() => api.del(`api/items/${confirm.id}`, { event_id: eventId }), 'Item dihapus.');
            setConfirm(null);
          }}
        />
      )}
    </div>
  );
}

/* ---------------- Item form ---------------- */
function ItemForm({ form, setForm, cats, onSave, eventId, toast }) {
  const [saving, setSaving] = useState(false);
  const [fields, setFields] = useState({});
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const total = (Number(form.qty) || 0) * (Number(form.unit_price) || 0);

  return (
    <Modal
      wide
      title={form.id ? 'Ubah item anggaran' : 'Item anggaran baru'}
      onClose={() => setForm(null)}
      footer={
        <>
          <div className="spacer" style={{ marginRight: 'auto', fontSize: 13, color: 'var(--muted)' }}>
            Subtotal: <strong style={{ color: 'var(--ink)', fontSize: 15 }}>{rupiah(total)}</strong>
          </div>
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
            {saving ? 'Menyimpan…' : form.id ? 'Simpan perubahan' : 'Tambah item'}
          </button>
        </>
      }
    >
      <div className="form-grid">
        <Field label="Nama item" className="full" error={fields.name}>
          <input className={`input ${fields.name ? 'is-error' : ''}`} autoFocus value={form.name} onChange={(e) => set('name')(e.target.value)} placeholder="mis. Paket prasmanan tamu" />
        </Field>

        <Field label="Kategori" error={fields.category_id}>
          <select className="select" value={form.category_id ?? ''} onChange={(e) => set('category_id')(e.target.value)}>
            <option value="">— tanpa kategori —</option>
            {cats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Vendor / penyedia" error={fields.vendor}>
          <input className="input" value={form.vendor || ''} onChange={(e) => set('vendor')(e.target.value)} placeholder="mis. Cinta Catering" />
        </Field>

        <Field label="Satuan" hint="pax, pcs, set, paket…" error={fields.unit}>
          <input className="input" value={form.unit} onChange={(e) => set('unit')(e.target.value)} placeholder="paket" list="unit-list" />
          <datalist id="unit-list">
            {['paket', 'pax', 'pcs', 'set', 'sesi', 'gram', 'box', 'hari', 'bulan', 'orang'].map((u) => (
              <option key={u} value={u} />
            ))}
          </datalist>
        </Field>

        <Field label="Jumlah (qty)" error={fields.qty}>
          <input className="input input-money" type="number" step="0.5" min="0" value={form.qty} onChange={(e) => set('qty')(parseNumber(e.target.value))} />
        </Field>

        <Field label="Harga satuan" error={fields.unit_price} className="full">
          <MoneyInput value={form.unit_price} onChange={set('unit_price')} />
        </Field>

        <Field label="Status" error={fields.status}>
          <select className="select" value={form.status} onChange={(e) => set('status')(e.target.value)}>
            {Object.entries(statusLabel).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Jatuh tempo pembayaran berikutnya" error={fields.due_date}>
          <input className="input" type="date" value={form.due_date || ''} onChange={(e) => set('due_date')(e.target.value)} />
        </Field>

        <Field label="Catatan" className="full" error={fields.notes} hint="mis. sudah termasuk 1 asisten, belum termasuk ongkir">
          <textarea className="textarea" value={form.notes || ''} onChange={(e) => set('notes')(e.target.value)} />
        </Field>
      </div>

      <label className="switch">
        <input type="checkbox" checked={Number(form.is_required) === 1} onChange={(e) => set('is_required')(e.target.checked ? 1 : 0)} />
        Item wajib ada (bukan opsional yang bisa dipangkas)
      </label>
    </Modal>
  );
}

/* ---------------- Category form ---------------- */
function CategoryForm({ form, setForm, onSave, summary }) {
  const [saving, setSaving] = useState(false);
  const [fields, setFields] = useState({});
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const budget = summary?.totals?.total_budget || 0;

  return (
    <Modal
      title={form.id ? 'Ubah kategori' : 'Kategori baru'}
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
        <Field label="Nama kategori" className="full" error={fields.name}>
          <input className={`input ${fields.name ? 'is-error' : ''}`} autoFocus value={form.name} onChange={(e) => set('name')(e.target.value)} placeholder="mis. Dekorasi & Bunga" />
        </Field>

        <Field label="Pagu (batas anggaran pos ini)" error={fields.planned_amount}>
          <MoneyInput value={form.planned_amount} onChange={set('planned_amount')} />
        </Field>

        <Field label="Urutan tampil" error={fields.sort_order}>
          <input className="input input-money" type="number" min="0" value={form.sort_order} onChange={(e) => set('sort_order')(Number(e.target.value))} />
        </Field>

        <Field label="Warna" className="full" error={fields.color}>
          <div className="row tight">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                title={c}
                onClick={() => set('color')(c)}
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 8,
                  background: c,
                  border: form.color === c ? '2.5px solid var(--ink)' : '1px solid rgba(0,0,0,.08)',
                  transform: form.color === c ? 'scale(1.08)' : 'none',
                }}
              />
            ))}
          </div>
        </Field>
      </div>

      {budget > 0 && (
        <p className="hint">
          Pagu {rupiah(form.planned_amount || 0)} ={' '}
          {(((Number(form.planned_amount) || 0) / budget) * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 })}% dari pagu total {rupiah(budget)}.
        </p>
      )}
    </Modal>
  );
}

/* ---------------- Quick pay (DP / lunas) ---------------- */
function QuickPay({ item, onClose, onDone }) {
  const { eventId, run } = useApp();
  const [mode, setMode] = useState('dp');
  const [percent, setPercent] = useState(30);
  const [date, setDate] = useState(todayISO());
  const [saving, setSaving] = useState(false);
  const target = mode === 'lunas' ? item.remaining : Math.round((item.total * percent) / 100) - item.paid;

  return (
    <Modal
      title="Pembayaran cepat"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            Batal
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={saving || target <= 0}
            onClick={async () => {
              setSaving(true);
              try {
                await run(() => api.post(`api/items/${item.id}/auto-pay`, { event_id: eventId, mode, percent, paid_at: date }), 'Pembayaran tercatat.');
                onDone();
              } finally {
                setSaving(false);
              }
            }}
          >
            {saving ? 'Menyimpan…' : `Catat ${rupiah(Math.max(0, target))}`}
          </button>
        </>
      }
    >
      <div className="insight info">
        <Icon name="info" size={16} />
        <span>
          {item.name} — total {rupiah(item.total)}, sudah dibayar {rupiah(item.paid)}, sisa {rupiah(item.remaining)}.
        </span>
      </div>

      <div className="segmented">
        <button type="button" className={mode === 'dp' ? 'is-active' : ''} onClick={() => setMode('dp')}>
          Bayar DP
        </button>
        <button type="button" className={mode === 'lunas' ? 'is-active' : ''} onClick={() => setMode('lunas')}>
          Pelunasan
        </button>
      </div>

      {mode === 'dp' && (
        <Field label={`Persentase DP: ${percent}%`}>
          <input type="range" min="5" max="100" step="5" value={percent} onChange={(e) => setPercent(Number(e.target.value))} />
        </Field>
      )}

      <Field label="Tanggal bayar">
        <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </Field>

      {target <= 0 && <p className="err">Target pembayaran sudah tercapai — tidak ada sisa untuk {mode === 'dp' ? `${percent}% DP` : 'pelunasan'}.</p>}
    </Modal>
  );
}
