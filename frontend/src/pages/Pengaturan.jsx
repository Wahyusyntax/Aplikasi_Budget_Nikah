import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { api } from '../lib/api.js';
import { Badge, Card, Confirm, Field, Icon, Modal, MoneyInput, Stat } from '../components/ui.jsx';
import { angka, rupiah, shortMoney, tanggal } from '../lib/format.js';

export default function Pengaturan() {
  const { summary, event, events, eventId, run, loadEvents, selectEvent, user, saveProfile, busy, toast } = useApp();
  const [form, setForm] = useState(null);
  const [err, setErr] = useState({});
  const [saved, setSaved] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [acc, setAcc] = useState({ name: user?.name || '', current_password: '', password: '', password2: '' });
  const [accErr, setAccErr] = useState({});
  const [health, setHealth] = useState(null);
  const [dupe, setDupe] = useState(null);

  useEffect(() => {
    if (event) {
      setForm({
        title: event.title || '',
        bride_name: event.bride_name || '',
        groom_name: event.groom_name || '',
        akad_date: event.akad_date || '',
        reception_date: event.reception_date || '',
        venue: event.venue || '',
        city: event.city || '',
        guest_target: event.guest_target || 0,
        total_budget: event.total_budget || 0,
      });
    }
  }, [event?.id]);

  useEffect(() => {
    api.get('api/ping').then(setHealth).catch(() => setHealth({ ok: false }));
  }, []);

  const set = (k, v) => {
    setForm((p) => ({ ...p, [k]: v }));
    setSaved(false);
  };

  const dirty = useMemo(() => {
    if (!form || !event) return false;
    const norm = (v) => (v === null || v === undefined ? '' : String(v));
    return Object.keys(form).some((k) => norm(form[k]) !== norm(event[k]));
  }, [form, event]);

  async function submit(e) {
    e.preventDefault();
    try {
      setErr({});
      await run(() => api.put(`api/events/${eventId}`, form));
      await loadEvents(eventId);
      setSaved(true);
    } catch (ex) {
      setErr(ex.fields || {});
      setSaved(false);
    }
  }

  async function saveAccount(e) {
    e.preventDefault();
    if (acc.password && acc.password !== acc.password2) {
      setAccErr({ password2: 'Konfirmasi kata sandi tidak sama.' });
      return;
    }
    try {
      await saveProfile({
        name: acc.name,
        current_password: acc.current_password || undefined,
        password: acc.password || undefined,
      });
      setAcc((p) => ({ ...p, current_password: '', password: '', password2: '' }));
      setAccErr({});
    } catch (ex) {
      setAccErr(ex.fields || {});
    }
  }

  if (!summary || !form) return null;

  const t = summary.totals;

  return (
    <div className="stack">
      <div className="grid grid-stats">
        <Stat label="Acara terdaftar" value={angka(events.length)} foot={events.length > 1 ? 'gunakan pemilih acara di bilah atas' : 'tambah acara lain untuk membandingkan skenario'} tone="var(--primary)" />
        <Stat label="Pagu aktif" value={shortMoney(t.total_budget)} foot={`${angka(t.item_count)} item dirinci`} tone="var(--rose)" />
        <Stat label="Kategori & item" value={`${angka(t.category_count)} / ${angka(t.item_count)}`} foot={`${angka(t.over_categories)} kategori melewati pagu`} tone="var(--amber)" />
        <Stat label="Status server" value={health ? (health.ok && health.db ? 'Sehat' : 'Periksa DB') : '…'} foot={health?.php ? `PHP ${health.php}` : 'menghubungkan…'} tone={health?.db ? 'var(--green)' : 'var(--red)'} />
      </div>

      <div className="grid split-70-30">
        <div className="stack">
          <Card title="Detail acara" hint="Perubahan target tamu otomatis menskalakan item bersatuan pax">
            <form className="form-grid" onSubmit={submit}>
              <Field label="Judul acara" className="full" error={err.title}>
                <input className="input" value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="Resepsi Rani & Dimas" />
              </Field>
              <Field label="Nama mempelai wanita">
                <input className="input" value={form.bride_name} onChange={(e) => set('bride_name', e.target.value)} placeholder="Rani" />
              </Field>
              <Field label="Nama mempelai pria">
                <input className="input" value={form.groom_name} onChange={(e) => set('groom_name', e.target.value)} placeholder="Dimas" />
              </Field>
              <Field label="Tanggal akad">
                <input className="input" type="date" value={form.akad_date || ''} onChange={(e) => set('akad_date', e.target.value)} />
              </Field>
              <Field label="Tanggal resepsi" hint={form.reception_date ? tanggal(form.reception_date) : 'dipakai untuk hitung mundur'}>
                <input className="input" type="date" value={form.reception_date || ''} onChange={(e) => set('reception_date', e.target.value)} />
              </Field>
              <Field label="Tempat / venue">
                <input className="input" value={form.venue} onChange={(e) => set('venue', e.target.value)} placeholder="Gedung Balairung" />
              </Field>
              <Field label="Kota">
                <input className="input" value={form.city} onChange={(e) => set('city', e.target.value)} placeholder="Bandung" />
              </Field>
              <Field label="Target tamu" hint={t.per_guest_cost > 0 ? `biaya per tamu ${rupiah(t.per_guest_cost)}` : 'isi pagu & item untuk melihat biaya per tamu'}>
                <input className="input" type="number" min="0" max="20000" step="10" value={form.guest_target} onChange={(e) => set('guest_target', e.target.value)} />
              </Field>
              <Field label="Pagu total (plafon)">
                <MoneyInput value={form.total_budget} onChange={(v) => set('total_budget', v)} />
              </Field>

              <div className="full row" style={{ justifyContent: 'space-between' }}>
                <span className="hint">
                  {saved ? 'Perubahan tersimpan.' : dirty ? 'Ada perubahan yang belum disimpan.' : 'Semua tersimpan.'}
                </span>
                <div className="row tight">
                  <button type="button" className="btn" onClick={() => setConfirm({ kind: 'dupe' })}>
                    <Icon name="copy" size={16} /> Duplikat
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={!dirty || busy}>
                    <Icon name="check" size={16} /> Simpan perubahan
                  </button>
                </div>
              </div>
            </form>
          </Card>

          <Card title="Semua acara" right={<Badge tone="primary">{events.length}</Badge>}>
            <div className="list">
              {events.map((e) => (
                <div key={e.id} className="list-item" role={e.id === eventId ? 'current' : undefined}>
                  <span className={`dot ${e.id === eventId ? 'on' : ''}`} style={{ background: e.id === eventId ? 'var(--green)' : 'var(--line-strong)', width: 10, height: 10, borderRadius: 99 }} />
                  <div className="body">
                    <div className="t1">
                      {e.title}
                      {e.id === eventId && <Badge tone="green" >aktif</Badge>}
                    </div>
                    <div className="t2">
                      {e.item_count} item · pagu {shortMoney(e.total_budget)} · rincian {shortMoney(e.itemized)} · terbayar {shortMoney(e.paid)}
                      {e.task_total ? ` · checklist ${e.task_done}/${e.task_total}` : ''}
                    </div>
                  </div>
                  <div className="cell-actions">
                    {e.id !== eventId && (
                      <button type="button" className="btn btn-sm" onClick={() => selectEvent(e.id)}>
                        Buka
                      </button>
                    )}
                    <button type="button" className="btn btn-ghost btn-icon" onClick={() => setConfirm({ kind: 'delete', event: e })} aria-label={`Hapus acara ${e.title}`}>
                      <Icon name="trash" size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div className="stack">
          <Card title="Akun">
            <form className="stack-sm" onSubmit={saveAccount}>
              <Field label="Nama tampil" error={accErr.name}>
                <input className="input" value={acc.name} onChange={(e) => setAcc((p) => ({ ...p, name: e.target.value }))} />
              </Field>
              <Field label="Email">
                <input className="input" value={user?.email || ''} disabled />
              </Field>
              <div className="divider" />
              <p className="hint" style={{ fontWeight: 600, color: 'var(--ink-2)' }}>Ganti kata sandi (opsional)</p>
              <Field label="Kata sandi saat ini" error={accErr.current_password}>
                <input className="input" type="password" autoComplete="current-password" value={acc.current_password} onChange={(e) => setAcc((p) => ({ ...p, current_password: e.target.value }))} />
              </Field>
              <Field label="Kata sandi baru" error={accErr.password} hint="minimal 8 karakter, ada huruf & angka">
                <input className="input" type="password" autoComplete="new-password" value={acc.password} onChange={(e) => setAcc((p) => ({ ...p, password: e.target.value }))} />
              </Field>
              <Field label="Ulangi kata sandi baru" error={accErr.password2}>
                <input className="input" type="password" autoComplete="new-password" value={acc.password2} onChange={(e) => setAcc((p) => ({ ...p, password2: e.target.value }))} />
              </Field>
              <button type="submit" className="btn btn-primary" disabled={busy || (!acc.password && acc.name === user?.name)}>
                {acc.password ? 'Simpan nama & kata sandi' : 'Simpan profil'}
              </button>
            </form>
          </Card>

          <Card title="Keamanan & data">
            <ul className="bullet">
              <li>Kata sandi disimpan sebagai hash bcrypt — bukan teks polos.</li>
              <li>Tiap permintaan tulis membawa token CSRF; 8x gagal login mengunci akun 15 menit.</li>
              <li>Data acara dipisah per akun; lintas akun ditolak di level query, bukan hanya tampilan.</li>
              <li>Header keamanan (CSP, X-Frame-Options, nosniff, no-store) diset di backend.</li>
            </ul>
            <p className="hint" style={{ marginTop: 10, lineHeight: 1.55 }}>
              Backup cukup lewat ekspor Excel di menu Laporan. Untuk pemulihan penuh, dump tabel MySQL milik Anda.
            </p>
          </Card>

          <Card title="Zona berbahaya">
            <p className="hint" style={{ marginBottom: 10, lineHeight: 1.55 }}>
              Menghapus acara ikut menghapus kategori, item, pembayaran, tanggungan, dan checklist-nya. Riwayat pembayaran tidak bisa dibatalkan sendiri — ekspor dulu bila perlu arsip.
            </p>
            <button type="button" className="btn btn-danger" onClick={() => setConfirm({ kind: 'delete', event })}>
              <Icon name="trash" size={16} /> Hapus acara aktif
            </button>
          </Card>
        </div>
      </div>

      {confirm?.kind === 'dupe' && (
        <Modal
          title="Duplikat acara"
          onClose={() => setConfirm(null)}
          footer={
            <>
              <button type="button" className="btn" onClick={() => setConfirm(null)}>
                Batal
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={async () => {
                  const data = await run(() => api.post(`api/events/${eventId}/duplicate`, { title: dupe?.title || `${event.title} (salinan)` }));
                  if (data?.id) {
                    await loadEvents(data.id);
                    toast('Acara disalin (tanpa riwayat pembayaran).', 'success');
                  }
                  setConfirm(null);
                  setDupe(null);
                }}
              >
                Salin sekarang
              </button>
            </>
          }
        >
          <div className="stack-sm">
            <p style={{ fontSize: 14, lineHeight: 1.55, color: 'var(--ink-2)' }}>
              Salinan memakai judul baru, tanpa riwayat pembayaran dan tanpa tanda selesai checklist. Cocok untuk membandingkan dua skenario anggaran.
            </p>
            <Field label="Judul salinan">
              <input className="input" value={dupe?.title || `${event.title} (salinan)`} onChange={(e) => setDupe({ title: e.target.value })} autoFocus />
            </Field>
          </div>
        </Modal>
      )}

      {confirm?.kind === 'delete' && (
        <Confirm
          title="Hapus acara permanen?"
          text={`"${confirm.event.title}" beserta ${angka(confirm.event.item_count)} item, pembayaran, tanggungan, dan checklist akan dihapus. Tindakan ini tidak bisa dibatalkan.`}
          confirmLabel="Ya, hapus"
          busy={busy}
          onCancel={() => setConfirm(null)}
          onConfirm={async () => {
            const id = confirm.event.id;
            await run(() => api.del(`api/events/${id}`));
            setConfirm(null);
            await loadEvents();
            toast('Acara dihapus.', 'info');
          }}
        />
      )}
    </div>
  );
}
