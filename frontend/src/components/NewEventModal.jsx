import { useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { Field, Icon, Modal, MoneyInput } from './ui.jsx';
import { todayISO } from '../lib/format.js';

const PRESET = [
  { label: 'Sederah · 100 tamu', guests: 100, budget: 45_000_000 },
  { label: 'Menengah · 300 tamu', guests: 300, budget: 120_000_000 },
  { label: 'Besar · 600 tamu', guests: 600, budget: 250_000_000 },
];

/**
 * Modal "Acara baru". Bila pakai template, backend langsung mengisi
 * 11 kategori preset + item + pembagi biaya + checklist.
 */
export default function NewEventModal({ onClose }) {
  const { createEvent, busy, user } = useApp();
  const [err, setErr] = useState({});
  const [f, setF] = useState({
    title: '',
    bride_name: '',
    groom_name: '',
    akad_date: '',
    reception_date: '',
    venue: '',
    city: '',
    guest_target: 300,
    total_budget: 120_000_000,
    use_template: true,
  });
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));

  async function submit(e) {
    e.preventDefault();
    try {
      setErr({});
      await createEvent(f);
      onClose();
    } catch (ex) {
      setErr(ex.fields || {});
    }
  }

  return (
    <Modal
      title="Acara baru"
      onClose={onClose}
      wide
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            Batal
          </button>
          <button type="submit" form="new-event" className="btn btn-primary" disabled={busy}>
            <Icon name="plus" size={16} /> Buat acara
          </button>
        </>
      }
    >
      <form id="new-event" className="form-grid" onSubmit={submit}>
        <Field label="Judul acara" className="full" error={err.title} hint="Contoh: Resepsi Rani & Dimas">
          <input className={`input ${err.title ? 'is-error' : ''}`} value={f.title} onChange={(e) => set('title', e.target.value)} placeholder={`Resepsi ${user?.name || 'Anda'}`} autoFocus />
        </Field>

        <div className="full quick-picks">
          {PRESET.map((p) => (
            <button key={p.label} type="button" className="btn btn-sm" onClick={() => setF((x) => ({ ...x, guest_target: p.guests, total_budget: p.budget }))}>
              {p.label}
            </button>
          ))}
        </div>

        <Field label="Mempelai wanita">
          <input className="input" value={f.bride_name} onChange={(e) => set('bride_name', e.target.value)} placeholder="Rani" />
        </Field>
        <Field label="Mempelai pria">
          <input className="input" value={f.groom_name} onChange={(e) => set('groom_name', e.target.value)} placeholder="Dimas" />
        </Field>
        <Field label="Tanggal akad">
          <input className="input" type="date" value={f.akad_date} min={todayISO()} onChange={(e) => set('akad_date', e.target.value)} />
        </Field>
        <Field label="Tanggal resepsi" error={err.reception_date}>
          <input className="input" type="date" value={f.reception_date} min={f.akad_date || todayISO()} onChange={(e) => set('reception_date', e.target.value)} />
        </Field>
        <Field label="Venue">
          <input className="input" value={f.venue} onChange={(e) => set('venue', e.target.value)} placeholder="Gedung Serbaguna" />
        </Field>
        <Field label="Kota">
          <input className="input" value={f.city} onChange={(e) => set('city', e.target.value)} placeholder="Jakarta" />
        </Field>
        <Field label="Target tamu" error={err.guest_target}>
          <input className="input" type="number" min="0" max="20000" step="10" value={f.guest_target} onChange={(e) => set('guest_target', e.target.value)} />
        </Field>
        <Field label="Pagu total" error={err.total_budget}>
          <MoneyInput value={f.total_budget} onChange={(v) => set('total_budget', v)} />
        </Field>

        <label className="switch stack full">
          <input type="checkbox" checked={f.use_template} onChange={(e) => set('use_template', e.target.checked)} />
          <span className="switch-copy">
            <strong>Isi dengan template</strong>
            <em>11 kategori preset (catering, gedung, MUA, dekorasi, dll.) beserta item, pembagi biaya, dan 19 tugas checklist. Bisa dihapus satu-satu nanti.</em>
          </span>
        </label>
      </form>
    </Modal>
  );
}
