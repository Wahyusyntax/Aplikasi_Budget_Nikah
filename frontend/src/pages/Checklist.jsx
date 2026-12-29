import { useMemo, useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { api } from '../lib/api.js';
import { Card, Confirm, Empty, Field, Icon, Modal, Progress, Stat } from '../components/ui.jsx';import { Ring } from '../components/charts.jsx';
import { hitungMundur, tanggal, tanggalPendek, todayISO } from '../lib/format.js';

const BLANK = { id: 0, title: '', category: 'Umum', due_date: '' };
const KATEGORI = ['Umum', 'Dokumen', 'Vendor', 'Acara', 'Undangan', 'Keuangan', 'Hari-H'];

export default function Checklist() {
  const { summary, eventId, run, event } = useApp();
  const [modal, setModal] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [filter, setFilter] = useState('aktif');

  const tasks = summary?.checklist || [];
  const p = summary?.progress || {};

  const decorated = useMemo(
    () =>
      tasks.map((t) => {
        const info = t.done ? null : hitungMundur(t.due_date);
        return {
          ...t,
          phase: t.done ? 'done' : info?.phase === 'past' ? 'late' : info && ['urgent', 'soon'].includes(info.phase) ? 'soon' : 'normal',
          countdown: info,
        };
      }),
    [tasks],
  );

  const counts = useMemo(
    () => ({
      aktif: decorated.filter((t) => !t.done && t.phase !== 'late').length,
      late: decorated.filter((t) => t.phase === 'late').length,
      soon: decorated.filter((t) => t.phase === 'soon').length,
      done: decorated.filter((t) => t.done).length,
    }),
    [decorated],
  );

  const rows = useMemo(() => {
    const byDate = (a, b) => {
      if (!a.due_date) return 1;
      if (!b.due_date) return -1;
      return a.due_date < b.due_date ? -1 : a.due_date > b.due_date ? 1 : a.id - b.id;
    };
    if (filter === 'late') return decorated.filter((t) => t.phase === 'late').sort(byDate);
    if (filter === 'soon') return decorated.filter((t) => t.phase === 'soon').sort(byDate);
    if (filter === 'done') return decorated.filter((t) => t.done).sort((a, b) => (a.done_at < b.done_at ? 1 : -1));
    if (filter === 'aktif') return decorated.filter((t) => !t.done).sort(byDate);
    return [...decorated].sort(byDate);
  }, [decorated, filter]);

  const grouped = useMemo(() => {
    const map = new Map();
    rows.forEach((t) => {
      const key = t.due_date ? String(t.due_date).slice(0, 7) : 'Tanpa tanggal';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(t);
    });
    return [...map.entries()];
  }, [rows]);

  async function toggle(task) {
    await run(() => api.post(`api/checklist/${task.id}/toggle`, { event_id: eventId }), task.done ? 'Tugas dibuka kembali.' : 'Mantap, tugas selesai.');
  }

  async function save(form) {
    const body = { ...form, event_id: eventId, due_date: form.due_date || null };
    if (form.id) await run(() => api.put(`api/checklist/${form.id}`, body), 'Tugas diperbarui.');
    else await run(() => api.post('api/checklist', body), 'Tugas ditambahkan.');
    setModal(null);
  }

  async function fromTemplate() {
    await run(() => api.post('api/checklist/from-template', { event_id: eventId }), 'Template checklist ditambahkan (yang sama dilewati).');
  }

  if (!summary) return null;

  return (
    <div className="stack">
      <div className="grid grid-stats">
        <Stat label="Tugas selesai" value={`${p.task_done || 0}/${p.task_total || 0}`} foot={persenProgress(p.percent)} tone="var(--green)" trend="up" />
        <Stat label="Jatuh tempo ≤14 hari" value={String(counts.soon)} foot="segera dijadwalkan" tone="var(--amber)" />
        <Stat label="Terlambat" value={String(counts.late)} foot={counts.late ? 'harus diselesaikan' : 'aman, tidak ada'} tone={counts.late ? 'var(--red)' : 'var(--primary)'} />
        <Stat label="Progress persiapan" value={`${Math.round(p.percent || 0)}%`} foot={event?.title || '—'} tone="var(--rose)" />
      </div>

      <div className="grid split-70-30">
        <Card
          title="Checklist persiapan"
          hint="Kotak untuk menandai selesai"
          right={
            <div className="row tight">
              <button type="button" className="btn btn-sm" onClick={fromTemplate}>
                <Icon name="spark" size={15} /> Tambah template
              </button>
              <button type="button" className="btn btn-sm btn-primary" onClick={() => setModal(BLANK)}>
                <Icon name="plus" size={15} /> Tugas
              </button>
            </div>
          }
        >
          <div className="tabs">
            {[
              ['aktif', `Belum selesai (${counts.aktif + counts.late})`],
              ['soon', `Mendekat (${counts.soon})`],
              ['late', `Terlambat (${counts.late})`],
              ['done', `Selesai (${counts.done})`],
              ['all', 'Semua'],
            ].map(([k, label]) => (
              <button key={k} type="button" className={filter === k ? 'is-active' : ''} onClick={() => setFilter(k)}>
                {label}
              </button>
            ))}
          </div>

          {rows.length === 0 ? (
            <Empty
              icon="checklist"
              title={tasks.length === 0 ? 'Checklist masih kosong' : 'Tidak ada tugas pada filter ini'}
              text={
                tasks.length === 0
                  ? 'Mulai dari template 19 tugas persiapan — tinggal geser tanggal sesuai jadwal akad dan resepsi Anda.'
                  : 'Coba pilih tab lain, atau tandai tugas sebagai belum selesai.'
              }
              action={
                tasks.length === 0 ? (
                  <button type="button" className="btn btn-primary" onClick={fromTemplate}>
                    <Icon name="spark" size={16} /> Gunakan template
                  </button>
                ) : null
              }
            />
          ) : (
            <div className="stack">
              {grouped.map(([month, list]) => (
                <div key={month} className="tl-group">
                  <div className="tl-month">
                    <Icon name="calendar" size={14} />
                    {month === 'Tanpa tanggal' ? month : tanggal(`${month}-01`)}
                    <span className="badge gray">{list.length}</span>
                  </div>
                  <div className="tl-items">
                    {list.map((t) => (
                      <div key={t.id} className={`check ${t.done ? 'is-done' : ''} ${t.phase === 'late' ? 'is-late' : ''}`}>
                        <button type="button" className={`box ${t.done ? 'on' : ''}`} onClick={() => toggle(t)} aria-label={t.done ? 'Tandai belum selesai' : 'Tandai selesai'}>
                          {t.done ? <Icon name="check" size={14} strokeWidth={2.4} /> : null}
                        </button>
                        <div className="body">
                          <div className={`txt ${t.done ? 'done' : ''}`}>{t.title}</div>
                          <div className="meta">
                            <span className="badge gray">{t.category || 'Umum'}</span>
                            {t.due_date ? (
                              <span className={t.phase === 'late' ? 'danger-text' : t.phase === 'soon' ? 'amber-text' : ''}>
                                {t.done ? `selesai ${tanggalPendek(t.done_at)}` : `${tanggalPendek(t.due_date)}${t.countdown ? ` · ${t.countdown.label}` : ''}`}
                              </span>
                            ) : (
                              <span>tanpa tanggal</span>
                            )}
                          </div>
                        </div>
                        <div className="cell-actions">
                          <button type="button" className="btn btn-ghost btn-icon" onClick={() => setModal({ ...BLANK, ...t })} aria-label="Ubah tugas">
                            <Icon name="edit" size={15} />
                          </button>
                          <button type="button" className="btn btn-ghost btn-icon" onClick={() => setConfirm(t)} aria-label="Hapus tugas">
                            <Icon name="trash" size={15} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <div className="stack">
          <Card title="Capaian">
            <Ring value={p.percent || 0} label="checklist selesai" color="var(--green)" size={110} thickness={12} />
            <Progress value={p.percent || 0} label="Total progres" tone="green" />
          </Card>

          <Card title="Berdasarkan kategori">
            <div className="stack-sm">
              {Object.entries(
                tasks.reduce((acc, t) => {
                  const k = t.category || 'Umum';
                  acc[k] = acc[k] || { done: 0, total: 0 };
                  acc[k].total += 1;
                  if (t.done) acc[k].done += 1;
                  return acc;
                }, {}),
              )
                .sort((a, b) => b[1].total - a[1].total)
                .map(([k, v]) => (
                  <div key={k}>
                    <div className="row" style={{ justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
                      <span>{k}</span>
                      <span className="muted">
                        {v.done}/{v.total}
                      </span>
                    </div>
                    <Progress value={v.total ? (v.done / v.total) * 100 : 0} thin tone={v.done === v.total ? 'green' : v.done ? '' : 'amber'} />
                  </div>
                ))}
              {tasks.length === 0 && <p className="hint">Belum ada tugas.</p>}
            </div>
          </Card>

          {counts.late > 0 && (
            <div className="insight danger">
              <Icon name="warn" size={17} />
              <span>{counts.late} tugas sudah lewat jatuh tempo. Kerjakan dulu sebelum menambah yang baru.</span>
            </div>
          )}
        </div>
      </div>

      {modal && <TaskForm form={modal} onClose={() => setModal(null)} onSave={save} />}

      {confirm && (
        <Confirm
          title="Hapus tugas?"
          text={`"${confirm.title}" akan dihapus dari checklist.`}
          onCancel={() => setConfirm(null)}
          onConfirm={async () => {
            await run(() => api.del(`api/checklist/${confirm.id}`, { event_id: eventId }), 'Tugas dihapus.');
            setConfirm(null);
          }}
        />
      )}
    </div>
  );
}

function persenProgress(v) {
  const n = Number(v || 0);
  if (n >= 100) return 'semua tugas selesai';
  if (n === 0) return 'belum ada yang selesai';
  return `${Math.round(n)}% dari seluruh tugas`;
}

function TaskForm({ form, onClose, onSave }) {
  const [f, setF] = useState(form);
  const [err, setErr] = useState({});
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));

  async function submit(e) {
    e.preventDefault();
    if (!f.title.trim()) {
      setErr({ title: 'Tulis nama tugas.' });
      return;
    }
    await onSave(f);
  }

  return (
    <Modal
      title={f.id ? 'Ubah tugas' : 'Tugas baru'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            Batal
          </button>
          <button type="submit" form="task-form" className="btn btn-primary">
            {f.id ? 'Simpan' : 'Tambahkan'}
          </button>
        </>
      }
    >
      <form id="task-form" className="form-grid" onSubmit={submit}>
        <Field label="Tugas" error={err.title} className="full">
          <input className={`input ${err.title ? 'is-error' : ''}`} value={f.title} onChange={(e) => set('title', e.target.value)} placeholder="Booking MC dan hiburan" autoFocus />
        </Field>
        <Field label="Kelompok">
          <select className="select" value={f.category} onChange={(e) => set('category', e.target.value)}>
            {KATEGORI.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Target tanggal" hint={f.due_date ? hitungMundur(f.due_date)?.label : 'opsional'}>
          <input className="input" type="date" value={f.due_date || ''} min="2020-01-01" max="2035-12-31" onChange={(e) => set('due_date', e.target.value)} />
        </Field>
        <div className="row tight full">
          <span className="hint">Cepat:</span>
          <button type="button" className="btn btn-sm" onClick={() => set('due_date', todayISO())}>
            Hari ini
          </button>
          <button type="button" className="btn btn-sm" onClick={() => set('due_date', addDays(7))}>
            +7 hari
          </button>
          <button type="button" className="btn btn-sm" onClick={() => set('due_date', addDays(30))}>
            +30 hari
          </button>
          <button type="button" className="btn btn-sm" onClick={() => set('due_date', '')}>
            Kosongkan
          </button>
        </div>
      </form>
    </Modal>
  );
}

function addDays(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toLocaleDateString('sv-SE');
}
