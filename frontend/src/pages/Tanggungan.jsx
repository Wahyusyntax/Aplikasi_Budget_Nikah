import { useMemo, useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { api } from '../lib/api.js';
import { Badge, Card, Confirm, Empty, Field, Icon, Modal, MoneyInput, Progress, Stat } from '../components/ui.jsx';
import { Donut } from '../components/charts.jsx';
import { angka, persen, relasiLabel, rupiah, shortMoney } from '../lib/format.js';

const BLANK = { id: 0, name: '', relation: 'pengantin_wanita', share_percent: 50, paid_amount: 0, note: '' };

export default function Tanggungan() {
  const { summary, eventId, run } = useApp();
  const [modal, setModal] = useState(null);
  const [confirm, setConfirm] = useState(null);

  const funders = summary?.funders || [];
  const t = summary?.totals;
  const shareTotal = Number(summary?.funder_share_total || 0);
  const itemized = t?.itemized || 0;
  const fundedPaid = Number(summary?.funded_paid || 0);
  const stillOpen = Math.max(0, itemized - fundedPaid);

  const donut = useMemo(
    () =>
      funders.map((f, i) => ({
        label: f.name,
        value: f.allocation,
        color: ['#6d5efc', '#e8508c', '#0f9d58', '#f5a623', '#2f80ed', '#a05cf0', '#12a5a5'][i % 7],
      })),
    [funders],
  );

  const totalPaid = funders.reduce((a, f) => a + f.paid_amount, 0);

  async function save(form) {
    const body = { ...form, event_id: eventId };
    if (form.id) await run(() => api.put(`api/funders/${form.id}`, body), 'Tanggungan diperbarui.');
    else await run(() => api.post('api/funders', body), 'Penanggung biaya ditambahkan.');
    setModal(null);
  }

  async function normalize() {
    await run(() => api.post('api/funders/normalize', { event_id: eventId }), 'Porsi dibagi rata sampai 100%.');
  }

  if (!summary) return null;

  return (
    <div className="stack">
      <div className="grid grid-stats">
        <Stat label="Basis pembagian" value={shortMoney(itemized)} foot={`${angka(t.item_count)} item dirinci`} tone="var(--primary)" />
        <Stat label="Setoran masuk" value={shortMoney(fundedPaid)} foot={`${persen(itemized > 0 ? (fundedPaid / itemized) * 100 : 0, 1)} dari rincian`} tone="var(--green)" trend="up" />
        <Stat label="Setoran belum masuk" value={shortMoney(stillOpen)} foot={funders.length ? `${angka(funders.filter((f) => f.remaining > 0).length)} penanggung masih kurang` : 'belum ada penanggung'} tone="var(--amber)" />
        <Stat label="Total porsi" value={persen(shareTotal, 1)} foot={shareTotal > 99.5 && shareTotal < 100.5 ? 'sudah pas 100%' : 'seharusnya 100%'} tone={shareTotal > 99.5 && shareTotal < 100.5 ? 'var(--rose)' : 'var(--red)'} />
      </div>

      <div className="grid split-70-30">
        <Card
          title="Siapa menanggung berapa"
          hint="Porsi dihitung dari total rincian item, bukan dari pagu"
          right={
            <div className="row tight">
              {funders.length > 0 && (
                <button type="button" className="btn btn-sm" onClick={normalize} title="Bagi rata sampai 100%">
                  <Icon name="spark" size={15} /> Bagi rata 100%
                </button>
              )}
              <button type="button" className="btn btn-sm btn-primary" onClick={() => setModal(BLANK)}>
                <Icon name="plus" size={15} /> Tambah
              </button>
            </div>
          }
        >
          {funders.length === 0 ? (
            <Empty
              icon="users"
              title="Belum ada pembagi beban"
              text="Tambahkan pihak yang ikut menanggung — misalnya pengantin, kedua keluarga, atau sponsor — supaya terlihat siapa masih kurang setor."
              action={
                <button type="button" className="btn btn-primary" onClick={() => setModal(BLANK)}>
                  <Icon name="plus" size={16} /> Tambah penanggung
                </button>
              }
            />
          ) : (
            <div className="list">
              {funders.map((f) => {
                const short = f.remaining > 0;
                return (
                  <div key={f.id} className="list-item" style={{ alignItems: 'stretch' }}>
                    <span className="avatar" style={{ background: 'linear-gradient(135deg, #6d5efc, #e8508c)', flex: '0 0 auto' }}>
                      {f.name.slice(0, 2).toUpperCase()}
                    </span>
                    <div className="body">
                      <div className="row tight" style={{ justifyContent: 'space-between' }}>
                        <div className="t1">{f.name}</div>
                        <div className="row tight">
                          <Badge tone={short ? 'amber' : 'green'}>{persen(f.share_percent, 1)}</Badge>
                          <button type="button" className="btn btn-ghost btn-icon" onClick={() => setModal({ ...BLANK, ...f })} aria-label={`Ubah ${f.name}`}>
                            <Icon name="edit" size={16} />
                          </button>
                          <button type="button" className="btn btn-ghost btn-icon" onClick={() => setConfirm(f)} aria-label={`Hapus ${f.name}`}>
                            <Icon name="trash" size={16} />
                          </button>
                        </div>
                      </div>
                      <div className="t2">
                        {relasiLabel[f.relation] || f.relation}
                        {f.note ? ` · ${f.note}` : ''}
                      </div>
                      <div className="funder-numbers">
                        <div>
                          <span>porsi</span>
                          <strong>{rupiah(f.allocation)}</strong>
                        </div>
                        <div>
                          <span>setor</span>
                          <strong>{rupiah(f.paid_amount)}</strong>
                        </div>
                        <div>
                          <span>{short ? 'kurang' : 'lebih'}</span>
                          <strong style={{ color: short ? 'var(--red)' : 'var(--green)' }}>{rupiah(Math.abs(f.remaining))}</strong>
                        </div>
                      </div>
                      <Progress value={f.percent_paid} tone={short ? 'amber' : 'green'} thin />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <div className="stack">
          {donut.length > 0 && (
            <Card title="Peta tanggungan">
              <Donut
                data={donut}
                size={150}
                thickness={20}
                stack
                centerTop={shortMoney(itemized)}
                centerBottom="total rincian"
              />
            </Card>
          )}

          <Card title="Ringkasan">
            <div className="stack-sm">
              <div className="row" style={{ justifyContent: 'space-between', fontSize: 13.5 }}>
                <span className="muted">Total setoran masuk</span>
                <strong>{rupiah(totalPaid)}</strong>
              </div>
              <div className="row" style={{ justifyContent: 'space-between', fontSize: 13.5 }}>
                <span className="muted">Kebutuhan belum tertutup</span>
                <strong style={{ color: stillOpen > 0 ? 'var(--red)' : 'var(--green)' }}>{rupiah(stillOpen)}</strong>
              </div>
              <Progress value={itemized > 0 ? (fundedPaid / itemized) * 100 : 0} label="Kemajuan setoran" />
              <p className="hint" style={{ lineHeight: 1.55 }}>
                Angka di halaman ini mengikuti rincian item di menu <strong>Anggaran</strong>. Saat menambah item baru, porsi tiap penanggung ikut menyesuaikan tanpa perlu diubah manual.
              </p>
            </div>
          </Card>

          {shareTotal < 99.5 && (
            <div className="insight warning">
              <Icon name="warn" size={17} />
              <span>
                Porsi baru {persen(shareTotal, 1)} — sisa {persen(100 - shareTotal, 1)} belum dibagi. Tekan <strong>Bagi rata 100%</strong> atau atur manual.
              </span>
            </div>
          )}
          {shareTotal > 100.5 && (
            <div className="insight danger">
              <Icon name="warn" size={17} />
              <span>Total porsi {persen(shareTotal, 1)} melewati 100%. Sebagian biaya dihitung ganda.</span>
            </div>
          )}
        </div>
      </div>

      {modal && <FunderForm form={modal} onClose={() => setModal(null)} onSave={save} itemized={itemized} />}

      {confirm && (
        <Confirm
          title="Hapus penanggung?"
          text={`"${confirm.name}" dan catatan setorannya akan dihapus. Item dan pembayaran vendor tidak ikut terhapus.`}
          busy={false}
          onCancel={() => setConfirm(null)}
          onConfirm={async () => {
            await run(() => api.del(`api/funders/${confirm.id}`, { event_id: eventId }), 'Penanggung dihapus.');
            setConfirm(null);
          }}
        />
      )}
    </div>
  );
}

function FunderForm({ form, onClose, onSave, itemized }) {
  const [f, setF] = useState(form);
  const [err, setErr] = useState({});
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const preview = (itemized * Number(f.share_percent || 0)) / 100;

  async function submit(e) {
    e.preventDefault();
    if (!f.name.trim()) {
      setErr({ name: 'Nama wajib diisi.' });
      return;
    }
    await onSave(f);
  }

  return (
    <Modal
      title={f.id ? 'Ubah penanggung biaya' : 'Penanggung biaya baru'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            Batal
          </button>
          <button type="submit" form="funder-form" className="btn btn-primary">
            {f.id ? 'Simpan perubahan' : 'Tambahkan'}
          </button>
        </>
      }
    >
      <form id="funder-form" className="form-grid" onSubmit={submit}>
        <Field label="Nama" error={err.name} className="full">
          <input className={`input ${err.name ? 'is-error' : ''}`} value={f.name} onChange={(e) => set('name', e.target.value)} placeholder="Keluarga Besar Rani" autoFocus />
        </Field>

        <Field label="Peran">
          <select className="select" value={f.relation} onChange={(e) => set('relation', e.target.value)}>
            {Object.entries(relasiLabel).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Porsi (%)" hint={`≈ ${rupiah(preview)} dari rincian`}>
          <div className="row tight">
            <input
              className="input"
              type="number"
              min="0"
              max="100"
              step="0.5"
              style={{ width: 96 }}
              value={f.share_percent}
              onChange={(e) => set('share_percent', e.target.value)}
            />
            <input type="range" min="0" max="100" step="1" value={Math.min(100, Number(f.share_percent) || 0)} onChange={(e) => set('share_percent', e.target.value)} style={{ flex: 1 }} />
          </div>
        </Field>

        <Field label="Sudah disetor" className="full">
          <MoneyInput value={f.paid_amount} onChange={(v) => set('paid_amount', v)} />
        </Field>

        <Field label="Catatan" className="full" hint="Contoh: dibayar lewat transfer rekening ibu, termin 2">
          <input className="input" value={f.note || ''} onChange={(e) => set('note', e.target.value)} placeholder="opsional" />
        </Field>

        <div className="quick-percs">
          <span className="hint">Cepat:</span>
          {[50, 40, 33, 25, 20, 10, 0].map((p) => (
            <button type="button" key={p} className="btn btn-sm" onClick={() => set('share_percent', p)}>
              {p}%
            </button>
          ))}
        </div>
      </form>
    </Modal>
  );
}
