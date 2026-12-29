import { useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { Field, Icon, MoneyInput } from '../components/ui.jsx';

const FEATURES = [
  ['budget', 'Pagu per kategori', 'Catering, gedung, MUA, dokumentasi — semua ada batasnya, jadi terbiasa melihat selisih sebelum terlambat.'],
  ['receipt', 'Pantau DP & pelunasan', 'Catat tiap pembayaran vendor, aplikasi yang hitung sisa kewajiban dan siapa yang belum dibayar.'],
  ['users', 'Bagi beban biaya', 'Tentukan porsi keluarga istri, suami, dan tabungan kalian. Kekurangan tiap pihak langsung terlihat.'],
  ['checklist', 'Timeline H-12 bulan', 'Checklist persiapan dengan tenggat nyata, lengkap dengan penanda tugas yang molor.'],
];

export default function Auth() {
  const { login, register, busy } = useApp();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '', password_confirmation: '' });
  const [budget, setBudget] = useState(120000000);
  const [guests, setGuests] = useState(300);
  const [reception, setReception] = useState('');
  const [fields, setFields] = useState({});
  const [error, setError] = useState('');

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e) {
    e.preventDefault();
    setError('');
    setFields({});
    try {
      if (mode === 'login') await login(form.email.trim(), form.password);
      else {
        await register({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          password_confirmation: form.password_confirmation,
          total_budget: budget,
          guest_target: guests,
          reception_date: reception || null,
        });
      }
    } catch (err) {
      setFields(err.fields || {});
      setError(err.message);
    }
  }

  async function useDemo() {
    setMode('login');
    setForm({ name: '', email: 'demo@budgetnikah.test', password: 'Demo1234', password_confirmation: '' });
    setError('');
    try {
      await login('demo@budgetnikah.test', 'Demo1234');
    } catch (err) {
      setError('Akun demo belum diinstal. Jalankan: php backend/bin/install.php --demo');
    }
  }

  return (
    <div className="auth">
      <aside className="auth-aside">
        <div className="brand" style={{ paddingBottom: 10 }}>
          <span className="brand-mark">
            <Icon name="ring" size={21} strokeWidth={1.6} />
          </span>
          <div>
            <div className="brand-name">Budget Nikah</div>
            <div className="brand-sub">perencana anggaran pernikahan</div>
          </div>
        </div>

        <h2>Menikah itu indah. Hitungannya jangan bikin pusing.</h2>
        <p>
          Satu tempat untuk menaruh pagu per pos, daftar vendor, uang muka yang sudah keluar, dan siapa menanggung berapa — sampai hari H benar-benar tiba.
        </p>

        <div className="auth-feats">
          {FEATURES.map(([icon, t, d]) => (
            <div className="auth-feat" key={t}>
              <i>
                <Icon name={icon} size={13} />
              </i>
              <div>
                <strong style={{ display: 'block', color: '#fff', marginBottom: 2 }}>{t}</strong>
                <span style={{ color: '#c4bce6', fontSize: 12.8, lineHeight: 1.5 }}>{d}</span>
              </div>
            </div>
          ))}
        </div>
      </aside>

      <main className="auth-main">
        <form className="auth-card" onSubmit={submit}>
          <div className="segmented" role="tablist">
            <button type="button" className={mode === 'login' ? 'is-active' : ''} onClick={() => setMode('login')} role="tab" aria-selected={mode === 'login'}>
              Masuk
            </button>
            <button type="button" className={mode === 'register' ? 'is-active' : ''} onClick={() => setMode('register')} role="tab" aria-selected={mode === 'register'}>
              Buat akun
            </button>
          </div>

          <h1 style={{ marginTop: 2 }}>{mode === 'login' ? 'Selamat datang kembali' : 'Mulai rencana anggaranmu'}</h1>

          {mode === 'register' && (
            <Field label="Nama kamu" error={fields.name}>
              <input className={`input ${fields.name ? 'is-error' : ''}`} value={form.name} onChange={(e) => set('name')(e.target.value)} placeholder="mis. Rani Amelia" autoComplete="name" />
            </Field>
          )}

          <Field label="Email" error={fields.email}>
            <input
              className={`input ${fields.email ? 'is-error' : ''}`}
              type="email"
              value={form.email}
              onChange={(e) => set('email')(e.target.value)}
              placeholder="nama@email.com"
              autoComplete="email"
              required
            />
          </Field>

          <Field label="Kata sandi" error={fields.password} hint={mode === 'register' ? 'Minimal 8 karakter, gabungan huruf dan angka.' : null}>
            <input
              className={`input ${fields.password ? 'is-error' : ''}`}
              type="password"
              value={form.password}
              onChange={(e) => set('password')(e.target.value)}
              placeholder="••••••••"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              required
            />
          </Field>

          {mode === 'register' && (
            <>
              <Field label="Ulangi kata sandi" error={fields.password_confirmation || fields.password2}>
                <input
                  className="input"
                  type="password"
                  value={form.password_confirmation}
                  onChange={(e) => set('password_confirmation')(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="new-password"
                />
              </Field>

              <div className="form-grid">
                <Field label="Pagu total (opsional)" error={fields.total_budget}>
                  <MoneyInput value={budget} onChange={setBudget} />
                </Field>
                <Field label="Target tamu" error={fields.guest_target}>
                  <input className="input input-money" type="number" min="0" value={guests} onChange={(e) => setGuests(Number(e.target.value))} />
                </Field>
                <Field label="Tanggal resepsi" className="full" error={fields.reception_date} hint="Dipakai untuk menghitung H- dan tenggat checklist.">
                  <input className="input" type="date" value={reception} onChange={(e) => setReception(e.target.value)} />
                </Field>
              </div>
              <p className="hint">
                11 pos anggaran umum (catering, gedung, MUA, dekorasi, dokumentasi, undangan, hiburan, acara &amp; adat, transport, amunisi, dana darurat)
                akan dibuat otomatis sebagai titik awal.
              </p>
            </>
          )}

          {error && (
            <div className="insight danger">
              <Icon name="warn" size={17} />
              <span>{error}</span>
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            {busy ? 'Memproses…' : mode === 'login' ? 'Masuk' : 'Buat akun & anggaran awal'}
          </button>

          <button type="button" className="btn btn-ghost btn-block" onClick={useDemo} disabled={busy}>
            <Icon name="spark" size={16} /> Isi ulang dengan data contoh
          </button>

          <p className="auth-demo">
            Data tersimpan di database MySQL kamu sendiri. Tidak ada informasi yang dikirim ke pihak ketiga, dan kata sandi disimpan sebagai hash bcrypt.
          </p>
        </form>
      </main>
    </div>
  );
}
